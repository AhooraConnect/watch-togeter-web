import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { Film, Play, RefreshCw } from 'lucide-react';
import { useI18n } from '../i18n/translations';
import type { WatchRoom } from '../types/watch';

interface VideoStageProps {
  room: WatchRoom;
  onUserPlay: (positionMs: number) => void;
  onUserPause: (positionMs: number) => void;
  onUserSeek: (positionMs: number, isPlaying: boolean) => void;
  onPlaybackError: (message: string) => void;
}

export function VideoStage({
  room,
  onUserPlay,
  onUserPause,
  onUserSeek,
  onPlaybackError,
}: VideoStageProps) {
  const { t } = useI18n();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const loadedUrlRef = useRef<string>('');
  const latestRoomRef = useRef<WatchRoom>(room);
  latestRoomRef.current = room;

  // Guard flags to prevent remote Firestore sync updates from echoing back to Firestore
  const skipRef = useRef({ play: false, pause: false, seeked: false });
  const skipTimerRef = useRef<number | null>(null);

  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  const hasPlayableUrl =
    room.sourceUrl.trim().length > 0 && room.sourceType !== 'LOCAL';

  const computeTargetSec = (r: WatchRoom): number => {
    const updatedMs = r.updatedAt?.toMillis() ?? Date.now();
    const elapsedMs = r.playing
      ? Math.max(0, Math.min(3_600_000, Date.now() - updatedMs))
      : 0;
    return Math.max(0, (r.timeMs + elapsedMs) / 1000);
  };

  const applyRemoteSync = (r: WatchRoom) => {
    const video = videoRef.current;
    if (!video || !r.sourceUrl || r.sourceType === 'LOCAL') return;

    if (skipTimerRef.current !== null) {
      window.clearTimeout(skipTimerRef.current);
    }
    skipRef.current = { play: false, pause: false, seeked: false };

    const targetSec = computeTargetSec(r);
    if (
      video.readyState >= 1 &&
      Math.abs(video.currentTime - targetSec) > 1.5
    ) {
      skipRef.current.seeked = true;
      try {
        video.currentTime = targetSec;
      } catch {
        skipRef.current.seeked = false;
      }
    }

    if (r.playing && video.paused) {
      skipRef.current.play = true;
      video
        .play()
        .then(() => setAutoplayBlocked(false))
        .catch(() => {
          skipRef.current.play = false;
          setAutoplayBlocked(true);
        });
    } else if (!r.playing && !video.paused) {
      skipRef.current.pause = true;
      video.pause();
      setAutoplayBlocked(false);
    }

    skipTimerRef.current = window.setTimeout(() => {
      skipRef.current = { play: false, pause: false, seeked: false };
    }, 6000);
  };

  // Load new video source (supports direct MP4/WebM, Google Drive direct URL, and HLS .m3u8)
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (!hasPlayableUrl) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      loadedUrlRef.current = '';
      video.removeAttribute('src');
      video.load();
      setAutoplayBlocked(false);
      return;
    }

    if (loadedUrlRef.current === room.sourceUrl) {
      return;
    }

    loadedUrlRef.current = room.sourceUrl;
    setAutoplayBlocked(false);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHls = /\.m3u8(\?|$)/i.test(room.sourceUrl);
    if (isHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(room.sourceUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          onPlaybackError(t('videoError'));
        }
      });
    } else {
      video.src = room.sourceUrl;
      video.load();
    }
  }, [hasPlayableUrl, room.sourceUrl, onPlaybackError, t]);

  // Apply sync whenever room playback state changes
  const roomUpdatedKey = room.updatedAt?.toMillis() ?? 0;
  useEffect(() => {
    if (!hasPlayableUrl) return;
    applyRemoteSync(room);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasPlayableUrl, room.playing, room.timeMs, roomUpdatedKey, room.sourceUrl]);

  useEffect(() => {
    return () => {
      if (skipTimerRef.current !== null) {
        window.clearTimeout(skipTimerRef.current);
      }
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, []);

  const handleLoadedMetadata = () => {
    applyRemoteSync(latestRoomRef.current);
  };

  const handlePlay = () => {
    if (skipRef.current.play) {
      skipRef.current.play = false;
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    setAutoplayBlocked(false);
    onUserPlay(Math.round(video.currentTime * 1000));
  };

  const handlePause = () => {
    if (skipRef.current.pause) {
      skipRef.current.pause = false;
      return;
    }
    const video = videoRef.current;
    if (!video || video.seeking) return;
    onUserPause(Math.round(video.currentTime * 1000));
  };

  const handleSeeked = () => {
    if (skipRef.current.seeked) {
      skipRef.current.seeked = false;
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    onUserSeek(Math.round(video.currentTime * 1000), !video.paused);
  };

  const handleManualSyncPlay = () => {
    const video = videoRef.current;
    if (!video) return;
    const targetSec = computeTargetSec(latestRoomRef.current);
    skipRef.current.seeked = true;
    try {
      video.currentTime = targetSec;
    } catch {
      skipRef.current.seeked = false;
    }
    skipRef.current.play = true;
    video
      .play()
      .then(() => setAutoplayBlocked(false))
      .catch(() => {
        skipRef.current.play = false;
      });
  };

  return (
    <div className="video-stage">
      <video
        ref={videoRef}
        className="video-element"
        controls={hasPlayableUrl}
        playsInline
        onLoadedMetadata={handleLoadedMetadata}
        onPlay={handlePlay}
        onPause={handlePause}
        onSeeked={handleSeeked}
        onError={() => {
          if (hasPlayableUrl) onPlaybackError(t('videoError'));
        }}
      />

      {hasPlayableUrl && (
        <div className="stage-overlay-top">
          <span className="stage-title-pill">
            {room.sourceTitle || room.title}
          </span>
          <span className="sync-pill">
            <RefreshCw size={13} />
            {t('syncedBadge')}
          </span>
        </div>
      )}

      {!hasPlayableUrl && (
        <div className="stage-empty">
          <div className="stage-empty-icon">
            <Film size={28} />
          </div>
          <h3>{t('emptyStageTitle')}</h3>
          <p>
            {room.sourceType === 'LOCAL'
              ? t('localOnlyNotice')
              : t('emptyStageDesc')}
          </p>
        </div>
      )}

      {autoplayBlocked && hasPlayableUrl && (
        <div className="autoplay-overlay">
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleManualSyncPlay}
          >
            <Play size={18} />
            {t('clickToSync')}
          </button>
        </div>
      )}
    </div>
  );
}

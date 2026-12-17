import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  Crown,
  Globe,
  Link2,
  LogOut,
  Users,
  X,
} from 'lucide-react';
import { ChatPanel } from '../components/ChatPanel';
import { VideoStage } from '../components/VideoStage';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/translations';
import {
  createOrJoinRoom,
  leaveRoom,
  observeMessages,
  observeRoom,
  observeUserProfile,
  saveUserProfile,
  sendMessage,
  syncPlayback,
  updateRoomSource,
} from '../services/watchTogetherService';
import type { RoomMessage, WatchRoom } from '../types/watch';
import {
  buildRoomInviteUrl,
  cleanNickname,
  cleanRoomCode,
  formatMillis,
  resolveVideoSource,
} from '../utils/videoUrl';

const NICK_STORAGE_KEY = 'watchtogether_nick';

export function WatchRoomPage() {
  const { roomCode: rawParam } = useParams<{ roomCode: string }>();
  const cleanCode = cleanRoomCode(rawParam ?? '');
  const navigate = useNavigate();
  const { user } = useAuth();
  const { lang, toggleLang, t } = useI18n();

  const initialNick =
    cleanNickname(
      localStorage.getItem(NICK_STORAGE_KEY) ||
        user?.displayName ||
        user?.email?.split('@')[0] ||
        'Viewer'
    ) || 'Viewer';

  const [nickname, setNickname] = useState(initialNick);
  const nicknameRef = useRef(nickname);
  nicknameRef.current = nickname;

  const [room, setRoom] = useState<WatchRoom | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [joined, setJoined] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [loadingSource, setLoadingSource] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  // Redirect to lobby if route param is invalid
  useEffect(() => {
    if (!cleanCode) {
      navigate('/', { replace: true });
    }
  }, [cleanCode, navigate]);

  // Keep user profile nickname in sync if available
  useEffect(() => {
    if (!user) return;
    return observeUserProfile(
      user.uid,
      (profile) => {
        if (profile?.nickname) {
          setNickname(profile.nickname);
          localStorage.setItem(NICK_STORAGE_KEY, profile.nickname);
        }
      },
      () => {
        // Ignore non-fatal profile read error
      }
    );
  }, [user]);

  // Join or create the room on entry (handles direct /room/ABC123 links & Android-created rooms)
  useEffect(() => {
    if (!user || !cleanCode) return;
    let cancelled = false;
    setJoined(false);
    setError(null);

    const nick = nicknameRef.current;
    createOrJoinRoom(cleanCode, nick, t('actionJoined', { nick }))
      .then((initialRoom) => {
        if (cancelled) return;
        setRoom(initialRoom);
        if (initialRoom.sourceUrl && initialRoom.sourceType !== 'LOCAL') {
          setUrlInput(initialRoom.sourceUrl);
        }
        setJoined(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : 'Failed to connect to room.'
        );
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, cleanCode]);

  // Subscribe to real-time room & messages snapshots once joined
  useEffect(() => {
    if (!user || !cleanCode || !joined) return;

    const unsubRoom = observeRoom(
      cleanCode,
      (nextRoom) => {
        if (!nextRoom) {
          navigate('/', { replace: true });
          return;
        }
        setRoom(nextRoom);
      },
      (err) => setError(err.message)
    );

    const unsubMessages = observeMessages(
      cleanCode,
      user.uid,
      (nextMessages) => setMessages(nextMessages),
      (err) => setError(err.message)
    );

    return () => {
      unsubRoom();
      unsubMessages();
    };
  }, [user, cleanCode, joined, navigate]);

  const handleToggleLanguage = async () => {
    const nextLang = lang === 'fa' ? 'en' : 'fa';
    toggleLang();
    if (user) {
      try {
        await saveUserProfile(user.uid, nicknameRef.current, nextLang);
      } catch {
        // Ignore preference error
      }
    }
  };

  const handleCopyInvite = async () => {
    const inviteUrl = buildRoomInviteUrl(cleanCode, window.location.origin);
    try {
      await navigator.clipboard.writeText(inviteUrl);
      showToast(t('inviteCopied'));
    } catch {
      const input = document.createElement('input');
      input.value = inviteUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      showToast(t('inviteCopied'));
    }
  };

  const handleLeaveRoom = async () => {
    if (leaving) return;
    setLeaving(true);
    try {
      await leaveRoom(
        cleanCode,
        nicknameRef.current,
        t('actionLeft', { nick: nicknameRef.current }),
        room?.memberUids ?? []
      );
    } catch {
      // Proceed back to lobby even if room was removed
    } finally {
      setLeaving(false);
      navigate('/', { replace: true });
    }
  };

  const handleLoadSource = async (e: FormEvent) => {
    e.preventDefault();
    if (!room || loadingSource) return;

    const resolved = resolveVideoSource(urlInput);
    if (!resolved) {
      setError(t('invalidUrl'));
      return;
    }

    setLoadingSource(true);
    setError(null);
    try {
      await updateRoomSource(
        cleanCode,
        resolved.canonicalUrl,
        resolved.title,
        resolved.sourceType,
        nicknameRef.current,
        t('actionChangedSource', { nick: nicknameRef.current }),
        room.memberUids
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to update video source.'
      );
    } finally {
      setLoadingSource(false);
    }
  };

  const handleUserPlay = useCallback(
    (positionMs: number) => {
      if (!room) return;
      void syncPlayback(
        cleanCode,
        true,
        positionMs,
        nicknameRef.current,
        t('actionPlayed', { nick: nicknameRef.current }),
        room.memberUids
      ).catch((err) =>
        setError(err instanceof Error ? err.message : 'Playback sync failed.')
      );
    },
    [cleanCode, room, t]
  );

  const handleUserPause = useCallback(
    (positionMs: number) => {
      if (!room) return;
      void syncPlayback(
        cleanCode,
        false,
        positionMs,
        nicknameRef.current,
        t('actionPaused', { nick: nicknameRef.current }),
        room.memberUids
      ).catch((err) =>
        setError(err instanceof Error ? err.message : 'Playback sync failed.')
      );
    },
    [cleanCode, room, t]
  );

  const handleUserSeek = useCallback(
    (positionMs: number, isPlaying: boolean) => {
      if (!room) return;
      void syncPlayback(
        cleanCode,
        isPlaying,
        positionMs,
        nicknameRef.current,
        t('actionSeeked', {
          nick: nicknameRef.current,
          time: formatMillis(positionMs),
        }),
        room.memberUids
      ).catch((err) =>
        setError(err instanceof Error ? err.message : 'Seek sync failed.')
      );
    },
    [cleanCode, room, t]
  );

  const handlePlaybackError = useCallback((message: string) => {
    setError(message);
  }, []);

  const handleSendChat = useCallback(
    async (text: string) => {
      if (!room) return;
      await sendMessage(
        cleanCode,
        nicknameRef.current,
        text,
        'CHAT',
        room.memberUids
      );
    },
    [cleanCode, room]
  );

  if (!room && !error) {
    return (
      <div className="center-loader">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div className="spinner" />
          <span>{t('loadingRoom')}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="room-shell">
      <header className="topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => navigate('/')}
            title={t('backToLobby')}
            aria-label={t('backToLobby')}
          >
            <ArrowLeft size={18} />
          </button>

          <div className="room-header-title">
            <div className="room-header-name">
              <span className="hide-mobile">{t('roomPrefix')}</span>
              <span className="room-code-pill">{cleanCode}</span>
            </div>
            <div className="room-header-sub">
              <Users size={13} />
              <span>
                {t('watchingCount', { count: room?.memberCount ?? 0 })}
              </span>
              {room?.lastActionText && (
                <span className="hide-mobile">· {room.lastActionText}</span>
              )}
            </div>
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleCopyInvite()}
          >
            {toast ? <Check size={16} /> : <Link2 size={16} />}
            <span className="hide-mobile">{t('copyInvite')}</span>
          </button>

          <button
            type="button"
            className="btn btn-chip"
            onClick={() => void handleToggleLanguage()}
          >
            <Globe size={15} />
            <span className="hide-mobile">{t('languageToggle')}</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void handleLeaveRoom()}
            disabled={leaving}
            title={t('leaveRoom')}
          >
            <LogOut size={16} />
            <span className="hide-mobile">{t('leaveRoom')}</span>
          </button>
        </div>
      </header>

      <div className="room-grid">
        <div className="stage-column">
          <div className="source-bar">
            <form className="source-form" onSubmit={handleLoadSource}>
              <input
                className="input input-ltr"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={t('videoUrlHint')}
                autoComplete="off"
              />
              <button
                type="submit"
                className="btn btn-primary"
                disabled={!urlInput.trim() || loadingSource || !room}
                style={{ flexShrink: 0 }}
              >
                {t('loadLink')}
              </button>
            </form>

            {room && room.memberNames.length > 0 && (
              <div className="members-strip" aria-label={t('membersTitle')}>
                {room.memberNames.map((memberName, idx) => {
                  const isOwner = room.memberUids[idx] === room.ownerId;
                  return (
                    <span
                      key={`${room.memberUids[idx] ?? idx}-${memberName}`}
                      className="member-chip"
                    >
                      <span className="member-dot" />
                      <span>{memberName}</span>
                      {isOwner && (
                        <Crown
                          size={12}
                          color="var(--amber)"
                          aria-label={t('ownerBadge')}
                        />
                      )}
                    </span>
                  );
                })}
              </div>
            )}

            {error && (
              <div className="banner banner-error">
                <span>{error}</span>
                <button
                  type="button"
                  style={{
                    background: 'transparent',
                    border: 0,
                    padding: 2,
                    color: 'inherit',
                  }}
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                >
                  <X size={16} />
                </button>
              </div>
            )}
          </div>

          {room && (
            <VideoStage
              room={room}
              onUserPlay={handleUserPlay}
              onUserPause={handleUserPause}
              onUserSeek={handleUserSeek}
              onPlaybackError={handlePlaybackError}
            />
          )}
        </div>

        <ChatPanel
          messages={messages}
          currentUserId={user?.uid ?? ''}
          onSendMessage={handleSendChat}
        />
      </div>

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

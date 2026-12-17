import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Dices,
  Film,
  Globe,
  LogOut,
  Pause,
  Play,
  PlusCircle,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../i18n/translations';
import {
  createOrJoinRoom,
  deleteRoom,
  observeMyRooms,
  observeUserProfile,
  saveUserProfile,
} from '../services/watchTogetherService';
import type { WatchRoom } from '../types/watch';
import {
  cleanNickname,
  extractRoomCodeFromInput,
  generateRoomCode,
} from '../utils/videoUrl';

const NICK_STORAGE_KEY = 'watchtogether_nick';

export function LobbyPage() {
  const { user, signOut } = useAuth();
  const { lang, setLang, toggleLang, t } = useI18n();
  const navigate = useNavigate();

  const defaultNick =
    cleanNickname(
      localStorage.getItem(NICK_STORAGE_KEY) ||
        user?.displayName ||
        user?.email?.split('@')[0] ||
        ''
    ) || '';

  const [nickname, setNickname] = useState(defaultNick);
  const [roomInput, setRoomInput] = useState('');
  const [rooms, setRooms] = useState<WatchRoom[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);

  useEffect(() => {
    if (!user) return;

    const unsubProfile = observeUserProfile(
      user.uid,
      (profile) => {
        if (profile) {
          if (profile.nickname && !profileLoaded) {
            setNickname(profile.nickname);
            localStorage.setItem(NICK_STORAGE_KEY, profile.nickname);
          }
          if (!profileLoaded) {
            setLang(profile.languageCode);
          }
        }
        setProfileLoaded(true);
      },
      () => {
        setProfileLoaded(true);
      }
    );

    const unsubRooms = observeMyRooms(
      user.uid,
      (nextRooms) => setRooms(nextRooms),
      (err) => setError(err.message)
    );

    return () => {
      unsubProfile();
      unsubRooms();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const handleToggleLanguage = async () => {
    const nextLang = lang === 'fa' ? 'en' : 'fa';
    toggleLang();
    if (user) {
      const safeNick = cleanNickname(nickname) || defaultNick || 'Viewer';
      try {
        await saveUserProfile(user.uid, safeNick, nextLang);
      } catch {
        // Non-fatal preference sync error
      }
    }
  };

  const handleRandomCode = () => {
    setRoomInput(generateRoomCode());
    setError(null);
  };

  const handleEnterRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || busy) return;

    const cleanNick = cleanNickname(nickname);
    const cleanCode = extractRoomCodeFromInput(roomInput);
    if (!cleanNick || !cleanCode) {
      setError(t('invalidRoomInput'));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      localStorage.setItem(NICK_STORAGE_KEY, cleanNick);
      await saveUserProfile(user.uid, cleanNick, lang);
      await createOrJoinRoom(
        cleanCode,
        cleanNick,
        t('actionJoined', { nick: cleanNick })
      );
      navigate(`/room/${cleanCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to enter room.');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenRoom = (roomCode: string) => {
    const cleanNick = cleanNickname(nickname) || defaultNick || 'Viewer';
    localStorage.setItem(NICK_STORAGE_KEY, cleanNick);
    navigate(`/room/${roomCode}`);
  };

  const handleDeleteRoom = async (roomCode: string) => {
    setError(null);
    try {
      await deleteRoom(roomCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete room.');
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Play size={18} fill="currentColor" />
          </div>
          <span className="brand-title">{t('appName')}</span>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-chip"
            onClick={handleToggleLanguage}
          >
            <Globe size={15} />
            {t('languageToggle')}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void signOut()}
            title={t('signOut')}
          >
            <LogOut size={16} />
            <span className="hide-mobile">{t('signOut')}</span>
          </button>
        </div>
      </header>

      <main className="lobby-content">
        <section className="card">
          <div className="card-header">
            <h1>{t('lobbyTitle')}</h1>
            <p>{t('lobbyDesc')}</p>
          </div>

          <form className="card-body" onSubmit={handleEnterRoom}>
            {error && (
              <div className="banner banner-error">
                <span>{error}</span>
                <button
                  type="button"
                  className="btn-icon"
                  style={{
                    background: 'transparent',
                    border: 0,
                    minWidth: 28,
                    padding: 2,
                  }}
                  onClick={() => setError(null)}
                  aria-label="Dismiss error"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <label className="field">
              <span className="field-label">{t('nicknameLabel')}</span>
              <input
                className="input"
                value={nickname}
                onChange={(e) => setNickname(e.target.value.slice(0, 20))}
                placeholder={t('nicknameHint')}
                maxLength={20}
                autoComplete="nickname"
              />
            </label>

            <div className="field">
              <label className="field-label" htmlFor="room-code-input">
                {t('roomCodeLabel')}
              </label>
              <div className="input-row">
                <input
                  id="room-code-input"
                  className="input input-ltr"
                  value={roomInput}
                  onChange={(e) => setRoomInput(e.target.value)}
                  placeholder={t('roomCodeHint')}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  onClick={handleRandomCode}
                  title={t('randomCode')}
                  aria-label={t('randomCode')}
                >
                  <Dices size={18} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={busy}
            >
              <PlusCircle size={18} />
              {busy ? t('joiningRoom') : t('enterRoom')}
            </button>
          </form>
        </section>

        <section className="rooms-section">
          <h2 className="section-heading">
            <span>{t('yourRooms')}</span>
            <span style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
              {rooms.length}
            </span>
          </h2>

          {rooms.length === 0 ? (
            <div className="empty-card">
              <Film size={28} color="var(--amber)" />
              <span>{t('noRoomsYet')}</span>
            </div>
          ) : (
            <div className="rooms-grid">
              {rooms.map((room) => {
                const isOwner = user?.uid === room.ownerId;
                return (
                  <article key={room.id} className="room-card">
                    <button
                      type="button"
                      className="room-card-main"
                      onClick={() => handleOpenRoom(room.id)}
                    >
                      <div
                        className={`room-icon ${room.playing ? 'playing' : ''}`}
                      >
                        {room.playing ? (
                          <Play size={18} fill="currentColor" />
                        ) : (
                          <Pause size={18} />
                        )}
                      </div>
                      <div className="room-card-info">
                        <div className="room-card-title">{room.title || room.id}</div>
                        <div className="room-card-meta">
                          <span className="meta-online">
                            <Users size={13} />
                            {t('watchingCount', { count: room.memberCount })}
                          </span>
                          {room.sourceTitle && (
                            <span className="meta-source">
                              · {room.sourceTitle}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {isOwner && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        onClick={() => void handleDeleteRoom(room.id)}
                        title={t('deleteRoom')}
                        aria-label={t('deleteRoom')}
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

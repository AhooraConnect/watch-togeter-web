import { useState } from 'react';
import { AlertTriangle, Globe, LogIn, Play, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  isFirebaseConfigured,
} from '../firebase';
import { useI18n } from '../i18n/translations';

export function AuthPage() {
  const { t, toggleLang } = useI18n();
  const { signInWithGoogle, authError } = useAuth();
  const [busy, setBusy] = useState(false);

  const handleSignIn = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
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
            onClick={toggleLang}
          >
            <Globe size={15} />
            {t('languageToggle')}
          </button>
        </div>
      </header>

      <main className="auth-main">
        <section className="auth-card">
          <div className="auth-hero">
            <div className="auth-hero-badge">
              <Sparkles size={14} />
              Android + Web Sync
            </div>
            <h1>{t('appName')}</h1>
            <p>{t('tagline')}</p>
          </div>

          <div className="auth-body">
            <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
              {t('authSubtitle')}
            </p>

            {!isFirebaseConfigured && (
              <div className="banner banner-warn">
                <div style={{ display: 'flex', gap: 10 }}>
                  <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>{t('configWarningTitle')}</strong>
                    <div style={{ marginTop: 4 }}>{t('configWarningBody')}</div>
                  </div>
                </div>
              </div>
            )}

            {authError && <div className="banner banner-error">{authError}</div>}

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSignIn}
              disabled={busy}
            >
              <LogIn size={18} />
              {busy ? t('signingIn') : t('signInGoogle')}
            </button>

            <div className="auth-meta">
              <span>{FIREBASE_PROJECT_ID}</span>
              <span title={FIRESTORE_DATABASE_ID}>Firestore Sync</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

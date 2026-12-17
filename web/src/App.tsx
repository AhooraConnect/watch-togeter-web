import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { I18nProvider } from './i18n/translations';
import { AuthPage } from './pages/AuthPage';
import { LobbyPage } from './pages/LobbyPage';
import { WatchRoomPage } from './pages/WatchRoomPage';

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="center-loader">
        <div className="spinner" />
      </div>
    );
  }

  // Keep the current browser URL (e.g. /room/ABC123) intact while prompting for Google sign-in
  // so the user lands directly inside the invited room as soon as sign-in completes.
  if (!user) {
    return <AuthPage />;
  }

  return (
    <Routes>
      <Route path="/" element={<LobbyPage />} />
      <Route path="/room/:roomCode" element={<WatchRoomPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </I18nProvider>
  );
}

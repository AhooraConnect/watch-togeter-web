import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

export const FIREBASE_PROJECT_ID = 'gen-lang-client-0659233137';
export const FIRESTORE_DATABASE_ID =
  import.meta.env.VITE_FIRESTORE_DATABASE_ID ||
  'ai-studio-android-watchtog-781d1206-1325-4e7c-8992-84b89e84d202';

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    'AIzaSyDYvij9foHvWfH8M8tTqZRW8WuoTQn2zrY',
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    'gen-lang-client-0659233137.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || FIREBASE_PROJECT_ID,
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    'gen-lang-client-0659233137.firebasestorage.app',
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '229838931135',
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    '1:229838931135:web:6b1edceeb5148f5c41b20a',
};

export const isFirebaseConfigured =
  firebaseConfig.apiKey.trim().length > 0 &&
  !firebaseConfig.apiKey.startsWith('YOUR_');

export const firebaseApp: FirebaseApp = initializeApp(firebaseConfig);
export const auth: Auth = getAuth(firebaseApp);

// CRITICAL: Connect exclusively to the named Firestore database shared with Android.
// Never fall back to the default "(default)" database.
export const db: Firestore = getFirestore(firebaseApp, FIRESTORE_DATABASE_ID);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

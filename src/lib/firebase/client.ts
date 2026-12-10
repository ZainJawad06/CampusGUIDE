import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import {
  hasFirebaseConfig,
  isEmulatorMode,
  readFirebaseEnv,
  resolveFirebaseOptions,
  type FirebaseEnvConfig,
} from './env';

export {
  hasFirebaseConfig,
  isEmulatorMode,
  readFirebaseEnv,
  resolveFirebaseOptions,
  type FirebaseEnvConfig,
};

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let firestoreEmulatorConnected = false;

let appCheckInitialized = false;

function initOptionalAppCheck(app: FirebaseApp, env: FirebaseEnvConfig): void {
  if (appCheckInitialized) return;
  if (typeof window === 'undefined' || isEmulatorMode(env)) return;
  if (env.VITE_ENABLE_APP_CHECK !== 'true') return;
  const siteKey = env.VITE_FIREBASE_APP_CHECK_SITE_KEY?.trim();
  if (!siteKey) return;

  appCheckInitialized = true;
  void import('firebase/app-check')
    .then(({ initializeAppCheck, ReCaptchaV3Provider }) => {
      initializeAppCheck(app, {
        provider: new ReCaptchaV3Provider(siteKey),
        isTokenAutoRefreshEnabled: true,
      });
    })
    .catch(() => {
      appCheckInitialized = false;
    });
}

export function getFirebaseApp(): FirebaseApp {
  if (cachedApp) {
    return cachedApp;
  }

  const existing = getApps()[0];
  if (existing) {
    cachedApp = existing;
    initOptionalAppCheck(cachedApp, readFirebaseEnv());
    return cachedApp;
  }

  const env = readFirebaseEnv();
  if (!hasFirebaseConfig(env)) {
    throw new Error(
      'Firebase configuration is missing. Copy .env.example to .env.local or run with VITE_USE_EMULATORS=true.',
    );
  }

  cachedApp = initializeApp(resolveFirebaseOptions(env));
  initOptionalAppCheck(cachedApp, env);
  return cachedApp;
}

function createFirestoreInstance(app: FirebaseApp): Firestore {
  const canUseIndexedDb =
    typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';

  if (canUseIndexedDb) {
    try {
      return initializeFirestore(app, {
        localCache: persistentLocalCache({
          tabManager: persistentMultipleTabManager(),
        }),
      });
    } catch {
      return getFirestore(app);
    }
  }

  try {
    return initializeFirestore(app, {
      localCache: memoryLocalCache(),
    });
  } catch {
    return getFirestore(app);
  }
}

export function getFirebaseDb(): Firestore {
  const app = getFirebaseApp();
  if (!cachedDb) {
    cachedDb = createFirestoreInstance(app);
  }

  if (isEmulatorMode() && !firestoreEmulatorConnected) {
    const env = readFirebaseEnv();
    const fsHostPort = env.VITE_FIREBASE_FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
    const [fsHost = '127.0.0.1', fsPortStr = '8080'] = fsHostPort.split(':');
    const fsPort = Number(fsPortStr) || 8080;
    connectFirestoreEmulator(cachedDb, fsHost, fsPort);
    firestoreEmulatorConnected = true;
  }

  return cachedDb;
}

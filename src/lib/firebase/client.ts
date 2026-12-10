import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

export interface FirebaseEnvConfig {
  VITE_USE_EMULATORS?: string;
  VITE_FIREBASE_API_KEY?: string;
  VITE_FIREBASE_AUTH_DOMAIN?: string;
  VITE_FIREBASE_PROJECT_ID?: string;
  VITE_FIREBASE_STORAGE_BUCKET?: string;
  VITE_FIREBASE_MESSAGING_SENDER_ID?: string;
  VITE_FIREBASE_APP_ID?: string;
  VITE_FIREBASE_AUTH_EMULATOR_HOST?: string;
  VITE_FIREBASE_FIRESTORE_EMULATOR_HOST?: string;
  VITE_ENABLE_APP_CHECK?: string;
  VITE_FIREBASE_APP_CHECK_SITE_KEY?: string;
}

const DEFAULT_EMULATOR_OPTIONS: FirebaseOptions = {
  apiKey: 'demo-campusguide-api-key',
  authDomain: 'localhost',
  projectId: 'demo-campusguide',
  storageBucket: 'demo-campusguide.appspot.com',
  messagingSenderId: '000000000000',
  appId: '1:000000000000:web:demo',
};

let cachedApp: FirebaseApp | null = null;
let cachedAuth: Auth | null = null;
let cachedDb: Firestore | null = null;
let emulatorsConnected = false;

function readEnv(): FirebaseEnvConfig {
  return {
    VITE_USE_EMULATORS: import.meta.env.VITE_USE_EMULATORS,
    VITE_FIREBASE_API_KEY: import.meta.env.VITE_FIREBASE_API_KEY,
    VITE_FIREBASE_AUTH_DOMAIN: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    VITE_FIREBASE_PROJECT_ID: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    VITE_FIREBASE_STORAGE_BUCKET: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    VITE_FIREBASE_MESSAGING_SENDER_ID: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    VITE_FIREBASE_APP_ID: import.meta.env.VITE_FIREBASE_APP_ID,
    VITE_FIREBASE_AUTH_EMULATOR_HOST: import.meta.env.VITE_FIREBASE_AUTH_EMULATOR_HOST,
    VITE_FIREBASE_FIRESTORE_EMULATOR_HOST: import.meta.env.VITE_FIREBASE_FIRESTORE_EMULATOR_HOST,
    VITE_ENABLE_APP_CHECK: import.meta.env.VITE_ENABLE_APP_CHECK,
    VITE_FIREBASE_APP_CHECK_SITE_KEY: import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY,
  };
}

export function isEmulatorMode(env: FirebaseEnvConfig = readEnv()): boolean {
  return env.VITE_USE_EMULATORS === 'true';
}

export function hasFirebaseConfig(env: FirebaseEnvConfig = readEnv()): boolean {
  if (isEmulatorMode(env)) {
    return true;
  }
  return Boolean(
    env.VITE_FIREBASE_API_KEY &&
      env.VITE_FIREBASE_PROJECT_ID &&
      env.VITE_FIREBASE_APP_ID,
  );
}

export function resolveFirebaseOptions(env: FirebaseEnvConfig = readEnv()): FirebaseOptions {
  if (isEmulatorMode(env)) {
    return {
      apiKey: env.VITE_FIREBASE_API_KEY || DEFAULT_EMULATOR_OPTIONS.apiKey,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || DEFAULT_EMULATOR_OPTIONS.authDomain,
      projectId: env.VITE_FIREBASE_PROJECT_ID || DEFAULT_EMULATOR_OPTIONS.projectId,
      storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || DEFAULT_EMULATOR_OPTIONS.storageBucket,
      messagingSenderId:
        env.VITE_FIREBASE_MESSAGING_SENDER_ID || DEFAULT_EMULATOR_OPTIONS.messagingSenderId,
      appId: env.VITE_FIREBASE_APP_ID || DEFAULT_EMULATOR_OPTIONS.appId,
    };
  }

  return {
    apiKey: env.VITE_FIREBASE_API_KEY,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: env.VITE_FIREBASE_APP_ID,
  };
}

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
    initOptionalAppCheck(cachedApp, readEnv());
    return cachedApp;
  }

  const env = readEnv();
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

export function getFirebaseClients(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  const app = getFirebaseApp();
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }
  if (!cachedDb) {
    cachedDb = createFirestoreInstance(app);
  }

  if (isEmulatorMode() && !emulatorsConnected) {
    const env = readEnv();
    const authUrl = env.VITE_FIREBASE_AUTH_EMULATOR_HOST || 'http://127.0.0.1:9099';
    const fsHostPort = env.VITE_FIREBASE_FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080';
    const [fsHost = '127.0.0.1', fsPortStr = '8080'] = fsHostPort.split(':');
    const fsPort = Number(fsPortStr) || 8080;

    connectAuthEmulator(cachedAuth, authUrl, { disableWarnings: true });
    connectFirestoreEmulator(cachedDb, fsHost, fsPort);
    emulatorsConnected = true;
  }

  return { app, auth: cachedAuth, db: cachedDb };
}

export function getFirebaseAuth(): Auth {
  return getFirebaseClients().auth;
}

export function getFirebaseDb(): Firestore {
  return getFirebaseClients().db;
}

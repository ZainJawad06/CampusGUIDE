import type { FirebaseOptions } from 'firebase/app';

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

export function readFirebaseEnv(): FirebaseEnvConfig {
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

export function isEmulatorMode(env: FirebaseEnvConfig = readFirebaseEnv()): boolean {
  return env.VITE_USE_EMULATORS === 'true';
}

export function hasFirebaseConfig(env: FirebaseEnvConfig = readFirebaseEnv()): boolean {
  if (isEmulatorMode(env)) {
    return true;
  }
  return Boolean(
    env.VITE_FIREBASE_API_KEY &&
      env.VITE_FIREBASE_PROJECT_ID &&
      env.VITE_FIREBASE_APP_ID,
  );
}

export function resolveFirebaseOptions(env: FirebaseEnvConfig = readFirebaseEnv()): FirebaseOptions {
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

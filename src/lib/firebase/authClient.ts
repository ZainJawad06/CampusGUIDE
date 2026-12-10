import { connectAuthEmulator, getAuth, type Auth } from 'firebase/auth';
import { getFirebaseApp, isEmulatorMode, readFirebaseEnv } from './client';

let cachedAuth: Auth | null = null;
let authEmulatorConnected = false;

/**
 * Lazily initializes Firebase Auth only in the admin chunk so public visitor bundles never load Auth SDK code.
 */
export function getFirebaseAuth(): Auth {
  const app = getFirebaseApp();
  if (!cachedAuth) {
    cachedAuth = getAuth(app);
  }

  if (isEmulatorMode() && !authEmulatorConnected) {
    const env = readFirebaseEnv();
    const authUrl = env.VITE_FIREBASE_AUTH_EMULATOR_HOST || 'http://127.0.0.1:9099';
    connectAuthEmulator(cachedAuth, authUrl, { disableWarnings: true });
    authEmulatorConnected = true;
  }

  return cachedAuth;
}

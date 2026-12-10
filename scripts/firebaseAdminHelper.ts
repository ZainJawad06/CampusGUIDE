import { getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

export interface ScriptTargetArgs {
  prod: boolean;
  confirmProject?: string;
  projectId: string;
}

export function parseFlagValue(argv: readonly string[], name: string): string | undefined {
  const prefix = `--${name}=`;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg) continue;
    if (arg === `--${name}`) {
      return argv[i + 1];
    }
    if (arg.startsWith(prefix)) {
      return arg.slice(prefix.length);
    }
  }
  return undefined;
}

export function hasFlag(argv: readonly string[], name: string): boolean {
  return argv.includes(`--${name}`);
}

export function resolveScriptTarget(argv: readonly string[]): ScriptTargetArgs {
  const prod = hasFlag(argv, 'prod');
  const confirmProject = parseFlagValue(argv, 'confirm-project');
  const explicitProject = parseFlagValue(argv, 'project');

  if (prod) {
    if (process.env.PRODUCTION_COMMANDS_ALLOWED !== 'true') {
      throw new Error(
        'Refusing to target production Firebase without PRODUCTION_COMMANDS_ALLOWED=true.',
      );
    }
    if (!confirmProject) {
      throw new Error('Production target requires --confirm-project <projectId>.');
    }
    if (explicitProject && explicitProject !== confirmProject) {
      throw new Error(
        `--project (${explicitProject}) does not match --confirm-project (${confirmProject}).`,
      );
    }
    return { prod: true, confirmProject, projectId: confirmProject };
  }

  // Default to local Firebase Emulators
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
  }
  if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
  }

  return {
    prod: false,
    projectId: explicitProject ?? 'demo-campusguide',
  };
}

export function getAdminClients(target: ScriptTargetArgs): {
  app: App;
  db: Firestore;
  auth: Auth;
} {
  const existing = getApps()[0];
  const app = existing ?? initializeApp({ projectId: target.projectId });
  return {
    app,
    db: getFirestore(app),
    auth: getAuth(app),
  };
}

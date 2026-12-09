import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { FieldValue } from 'firebase-admin/firestore';
import {
  getAdminClients,
  hasFlag,
  parseFlagValue,
  resolveScriptTarget,
} from './firebaseAdminHelper';

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const target = resolveScriptTarget(argv);
  const { auth, db } = getAdminClients(target);

  let uid = parseFlagValue(argv, 'uid');
  const name = parseFlagValue(argv, 'name');
  const email = parseFlagValue(argv, 'email');
  const password = parseFlagValue(argv, 'password');
  const datasetId = parseFlagValue(argv, 'dataset');
  const role = parseFlagValue(argv, 'role') ?? 'editor';
  const owner = hasFlag(argv, 'owner');
  const createAuth = hasFlag(argv, 'create-auth');

  if (!name || !email || (!uid && !createAuth)) {
    throw new Error(
      'Usage: npm run create:admin -- (--uid <UID> | --create-auth --password <pw>) --name "<Name>" --email "<email>" [--owner] [--dataset <id> --role <editor|supervisor>]',
    );
  }

  if (createAuth) {
    if (target.prod) {
      throw new Error('--create-auth is for local emulator testing only. Create production Auth users in Firebase Console.');
    }
    if (!password || password.length < 6) {
      throw new Error('--create-auth requires --password with at least 6 characters.');
    }
    try {
      const existing = await auth.getUserByEmail(email);
      uid = existing.uid;
    } catch {
      const created = await auth.createUser({
        uid: uid || undefined,
        email,
        password,
        displayName: name,
      });
      uid = created.uid;
    }
  }

  if (!uid) {
    throw new Error('Could not resolve user UID.');
  }

  await db.collection('admins').doc(uid).set(
    {
      name,
      email,
      active: true,
      isPlatformOwner: owner,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'create-admin-script',
    },
    { merge: true },
  );

  if (datasetId) {
    if (role !== 'editor' && role !== 'supervisor') {
      throw new Error(`Invalid --role "${role}". Expected "editor" or "supervisor".`);
    }
    await db
      .collection('datasets')
      .doc(datasetId)
      .collection('members')
      .doc(uid)
      .set({
        uid,
        role,
        name,
        email,
        active: true,
        createdAt: FieldValue.serverTimestamp(),
        createdBy: 'create-admin-script',
      });
  }

  console.log(
    `✓ Admin admins/${uid} (${email}, owner=${owner}) written` +
      (datasetId ? ` + datasets/${datasetId}/members/${uid} (${role})` : '') +
      ` in "${target.projectId}" (${target.prod ? 'PRODUCTION' : 'EMULATOR'}).`,
  );
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  void main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}

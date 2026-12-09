import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { FieldValue } from 'firebase-admin/firestore';
import { getAdminClients, parseFlagValue, resolveScriptTarget } from './firebaseAdminHelper';

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const target = resolveScriptTarget(argv);
  const uid = parseFlagValue(argv, 'uid');
  const name = parseFlagValue(argv, 'name');
  const email = parseFlagValue(argv, 'email');

  if (!uid || !name || !email) {
    throw new Error(
      'Usage: npm run bootstrap:owner -- --uid <UID> --name "<Full Name>" --email "<email>" [--prod --confirm-project <id>]',
    );
  }

  const { db } = getAdminClients(target);
  await db.collection('admins').doc(uid).set(
    {
      name,
      email,
      active: true,
      isPlatformOwner: true,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'bootstrap',
    },
    { merge: true },
  );

  console.log(
    `✓ Platform Owner admins/${uid} (${email}) created/updated in project "${target.projectId}" (${target.prod ? 'PRODUCTION' : 'EMULATOR'}).`,
  );
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  void main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  });
}

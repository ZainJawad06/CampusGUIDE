// @vitest-environment node
import path from 'node:path';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
} from 'firebase/firestore';
import { getApps as getAdminApps, initializeApp as initAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedDatasetToFirestore } from '../../scripts/seed-firestore';
import { createFirestoreDataService } from '../../src/data/firestoreAdapter';
import { createFirestoreAdminService } from '../../src/data/firestoreAdminService';
import type { DatasetData } from '../../src/data/types';
import { runPublish } from '../../src/lib/publish';

const PROJECT_ID = 'demo-campusguide';

function parseHostPort(raw: string | undefined, fallbackHost: string, fallbackPort: number) {
  if (!raw) return { host: fallbackHost, port: fallbackPort };
  const [host = fallbackHost, portStr = String(fallbackPort)] = raw.split(':');
  return { host, port: Number(portStr) || fallbackPort };
}

describe('Emulator integration: live publish propagation, editor block, and dataset isolation', () => {
  let adminClientApp: FirebaseApp;
  let publicClientApp: FirebaseApp;
  let supUid = '';
  let editorUid = '';

  beforeAll(async () => {
    if (!process.env.FIRESTORE_EMULATOR_HOST) {
      process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
    }
    if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
      process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    }

    const adminApp = getAdminApps()[0] ?? initAdminApp({ projectId: PROJECT_ID });
    const adminDb = getAdminFirestore(adminApp);
    const adminAuth = getAdminAuth(adminApp);

    const dataRoot = path.resolve(process.cwd(), 'public', 'data');
    await seedDatasetToFirestore(adminDb, 'demo', {
      dataRoot,
      overwrite: true,
      allowTodoVerify: true,
      publishValidNonDemo: true,
    });
    await seedDatasetToFirestore(adminDb, 'sample-college', {
      dataRoot,
      overwrite: true,
      allowTodoVerify: false,
      publishValidNonDemo: true,
    });

    const ensureUser = async (email: string, displayName: string) => {
      try {
        return await adminAuth.getUserByEmail(email);
      } catch {
        return await adminAuth.createUser({
          email,
          password: 'password123',
          displayName,
        });
      }
    };

    const supUser = await ensureUser('sup-int@example.invalid', 'Integration Supervisor');
    const edUser = await ensureUser('ed-int@example.invalid', 'Integration Editor');
    supUid = supUser.uid;
    editorUid = edUser.uid;

    await adminDb.collection('admins').doc(supUid).set({
      name: 'Integration Supervisor',
      email: 'sup-int@example.invalid',
      active: true,
      isPlatformOwner: false,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'integration-test',
    });
    await adminDb.collection('admins').doc(editorUid).set({
      name: 'Integration Editor',
      email: 'ed-int@example.invalid',
      active: true,
      isPlatformOwner: false,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'integration-test',
    });

    await adminDb.collection('datasets').doc('demo').collection('members').doc(supUid).set({
      uid: supUid,
      role: 'supervisor',
      name: 'Integration Supervisor',
      email: 'sup-int@example.invalid',
      active: true,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'integration-test',
    });
    await adminDb.collection('datasets').doc('demo').collection('members').doc(editorUid).set({
      uid: editorUid,
      role: 'editor',
      name: 'Integration Editor',
      email: 'ed-int@example.invalid',
      active: true,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'integration-test',
    });

    const fsEndpoint = parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1', 8080);
    const authOrigin = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;

    adminClientApp = initializeApp(
      {
        apiKey: 'demo-key',
        authDomain: 'localhost',
        projectId: PROJECT_ID,
        appId: '1:1:web:admin',
      },
      'integration-admin-client',
    );
    const adminClientAuth = getAuth(adminClientApp);
    connectAuthEmulator(adminClientAuth, authOrigin, { disableWarnings: true });
    const adminClientDb = initializeFirestore(adminClientApp, { localCache: memoryLocalCache() });
    connectFirestoreEmulator(adminClientDb, fsEndpoint.host, fsEndpoint.port);

    publicClientApp = initializeApp(
      { apiKey: 'demo-key', authDomain: 'localhost', projectId: PROJECT_ID, appId: '1:1:web:pub' },
      'integration-public-client',
    );
    const publicClientDb = initializeFirestore(publicClientApp, { localCache: memoryLocalCache() });
    connectFirestoreEmulator(publicClientDb, fsEndpoint.host, fsEndpoint.port);
  }, 30000);

  afterAll(async () => {
    await Promise.all([
      deleteApp(adminClientApp).catch(() => undefined),
      deleteApp(publicClientApp).catch(() => undefined),
    ]);
  });

  it('propagates supervisor publish to an active second listener within 5s, blocks editor publish, and preserves dataset isolation', async () => {
    const adminAuth = getAuth(adminClientApp);
    const adminDb = getFirestore(adminClientApp);
    const publicDb = getFirestore(publicClientApp);

    const publicService = createFirestoreDataService({ db: publicDb, timeoutMs: 2000 });

    const snapshots: DatasetData[] = [];
    let unsubDemo: (() => void) | undefined;

    try {
      // 1. Wait for initial live snapshot on public client
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('Timed out waiting for initial live snapshot')),
          5000,
        );
        unsubDemo = publicService.subscribeDataset(
          'demo',
          (data) => {
            if (!data) return;
            snapshots.push(data);
            if (data.meta.source === 'live' && data.meta.bundleVersions?.locations === 1) {
              clearTimeout(timer);
              resolve();
            }
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          },
        );
      });

      // 2. Sign in as Supervisor on client 1, edit GATE-MAIN draft, and publish
      await signInWithEmailAndPassword(adminAuth, 'sup-int@example.invalid', 'password123');
      const adminSvc = createFirestoreAdminService(adminDb);
      const drafts = await adminSvc.listDraftDocs('demo', 'locations');
      const gateWrapper = drafts.find((d) => d.docId === 'GATE-MAIN');
      expect(gateWrapper).toBeDefined();

      const updatedGate = {
        ...gateWrapper!.data,
        name: {
          ...(gateWrapper!.data.name as Record<string, string>),
          en: 'Demo Main Gate (Live Updated)',
        },
      };

      const v2Promise = new Promise<DatasetData>((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error('Second client did not receive live v2 update within 5s')),
          5000,
        );
        const checkLatest = () => {
          const match = snapshots.find((s) => s.meta.bundleVersions?.locations === 2);
          if (match) {
            clearTimeout(timer);
            resolve(match);
          }
        };
        const interval = setInterval(() => {
          checkLatest();
          if (snapshots.some((s) => s.meta.bundleVersions?.locations === 2)) {
            clearInterval(interval);
          }
        }, 50);
      });

      await adminSvc.saveDraftDoc('demo', 'locations', updatedGate, supUid, {
        expectedUpdatedAt: gateWrapper!.updatedAt,
      });
      const publishRes = await runPublish(
        adminDb,
        'demo',
        { uid: supUid, name: 'Integration Supervisor' },
        { acknowledgeDemoTodoVerify: true },
      );
      expect(publishRes.versions.locations).toBe(2);

      const updatedLive = await v2Promise;
      expect(updatedLive.meta.source).toBe('live');
      expect(updatedLive.locations.find((l) => l.id === 'GATE-MAIN')?.name.en).toBe(
        'Demo Main Gate (Live Updated)',
      );

      // 3. Sign in as Editor on client 1 -> can edit draft, CANNOT publish
      await signOut(adminAuth);
      await signInWithEmailAndPassword(adminAuth, 'ed-int@example.invalid', 'password123');

      const draftsForEd = await adminSvc.listDraftDocs('demo', 'locations');
      const gateForEd = draftsForEd.find((d) => d.docId === 'GATE-MAIN')!;
      await adminSvc.saveDraftDoc(
        'demo',
        'locations',
        {
          ...gateForEd.data,
          tags: ['gate', 'editor-edit'],
        },
        editorUid,
        { expectedUpdatedAt: gateForEd.updatedAt },
      );

      await expect(
        runPublish(
          adminDb,
          'demo',
          { uid: editorUid, name: 'Integration Editor' },
          { acknowledgeDemoTodoVerify: true },
        ),
      ).rejects.toThrow();

      // 4. Dataset isolation: demo editor cannot read sample-college drafts,
      // and sample-college live GATE-MAIN remains completely unaffected.
      await expect(adminSvc.listDraftDocs('sample-college', 'locations')).rejects.toThrow();

      const sampleLive = await publicService.getDataset('sample-college');
      expect(sampleLive).not.toBeNull();
      expect(sampleLive!.locations).toHaveLength(2);
      expect(sampleLive!.locations.find((l) => l.id === 'GATE-MAIN')?.name.en).toBe(
        'Sample College North Arch Gate',
      );
    } finally {
      unsubDemo?.();
      await signOut(adminAuth).catch(() => undefined);
    }
  }, 30000);
});

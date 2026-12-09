// @vitest-environment node
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  connectAuthEmulator,
  getAuth,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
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
import { createFirestoreAdminService } from '../../src/data/firestoreAdminService';
import { USER_ROLES } from '../../src/data/schemas';
import type { DatasetConfig, Location } from '../../src/data/types';
import { computeCompleteness } from '../../src/lib/completeness/computeCompleteness';
import { loadFreshPublishPreview } from '../../src/lib/publish';

const PROJECT_ID = 'demo-campusguide';
const DATASET_ID = 'wizard-emu';

function parseHostPort(raw: string | undefined, fallbackHost: string, fallbackPort: number) {
  if (!raw) return { host: fallbackHost, port: fallbackPort };
  const [host = fallbackHost, portStr = String(fallbackPort)] = raw.split(':');
  return { host, port: Number(portStr) || fallbackPort };
}

describe('Emulator integration: setup wizard progresses dataset from incomplete to 100%', () => {
  let clientApp: FirebaseApp;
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

    const user = await adminAuth
      .getUserByEmail('wizard-ed@example.invalid')
      .catch(() =>
        adminAuth.createUser({
          email: 'wizard-ed@example.invalid',
          password: 'password123',
          displayName: 'Wizard Editor',
        }),
      );
    editorUid = user.uid;

    const dsRef = adminDb.collection('datasets').doc(DATASET_ID);
    const cols = await dsRef.listCollections();
    for (const col of cols) {
      const snap = await col.get();
      for (const docSnap of snap.docs) {
        await docSnap.ref.delete();
      }
    }

    const initialConfig: DatasetConfig = {
      id: DATASET_ID,
      name: { en: 'Wizard College' },
      isDemo: false,
      status: 'draft',
      languages: ['en', 'ta'],
      defaultLanguage: 'en',
      timezone: 'Asia/Kolkata',
      supervisor: {
        name: 'Sup Name',
        role: 'Lead',
        email: 'sup@wizard.edu',
        phone: '+91 90000 00001',
      },
      qrBaseUrl: 'https://example.invalid/c/wizard-emu/l/',
    };

    await dsRef.set({
      ...initialConfig,
      archived: false,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'wizard-test',
    });
    await dsRef.collection('draft_config').doc('app').set(initialConfig);

    await adminDb.collection('admins').doc(editorUid).set({
      name: 'Wizard Editor',
      email: 'wizard-ed@example.invalid',
      active: true,
      isPlatformOwner: false,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'wizard-test',
    });
    await dsRef.collection('members').doc(editorUid).set({
      uid: editorUid,
      role: 'editor',
      name: 'Wizard Editor',
      email: 'wizard-ed@example.invalid',
      active: true,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'wizard-test',
    });

    const fsEndpoint = parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1', 8080);
    const authOrigin = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;

    clientApp = initializeApp(
      { apiKey: 'demo-key', authDomain: 'localhost', projectId: PROJECT_ID, appId: '1:1:web:wiz' },
      'wizard-client',
    );
    const auth = getAuth(clientApp);
    connectAuthEmulator(auth, authOrigin, { disableWarnings: true });
    const db = initializeFirestore(clientApp, { localCache: memoryLocalCache() });
    connectFirestoreEmulator(db, fsEndpoint.host, fsEndpoint.port);
    await signInWithEmailAndPassword(auth, 'wizard-ed@example.invalid', 'password123');
  }, 30000);

  afterAll(async () => {
    if (clientApp) {
      await signOut(getAuth(clientApp)).catch(() => undefined);
      await deleteApp(clientApp).catch(() => undefined);
    }
  });

  it('completes a dataset from empty drafts to 100% and persists wizard/state', async () => {
    const db = getFirestore(clientApp);
    const svc = createFirestoreAdminService(db);

    const preview0 = await loadFreshPublishPreview(db, DATASET_ID);
    const state0 = await svc.getWizardState(DATASET_ID);
    const comp0 = computeCompleteness({
      datasetId: DATASET_ID,
      config: preview0.draftConfig,
      locations: preview0.collected.active.locations,
      emergency: preview0.collected.active.emergency,
      overrides: preview0.collected.active.overrides,
      journeys: preview0.collected.active.journeys,
      situations: preview0.collected.active.situations,
      skippedSteps: state0.skippedSteps,
    });
    expect(comp0.percent).toBeLessThan(30);

    // Step 1: update qrBaseUrl to real domain + Tamil college name
    await svc.saveDraftConfig(
      DATASET_ID,
      {
        ...preview0.draftConfig,
        name: { en: 'Wizard College', ta: 'விசார்ட் கல்லூரி' },
        qrBaseUrl: 'https://wizard.college.edu/c/wizard-emu/l/',
      },
      editorUid,
    );

    // Step 2: add complete location
    const loc: Location = {
      id: 'GATE-1',
      category: 'gate',
      name: { en: 'Main Gate', ta: 'முதன்மை வாயில்' },
      altNames: {},
      whereText: { en: 'South Road', ta: 'தெற்கு சாலை' },
      tags: ['gate'],
      timings: { weekly: { mon: [], tue: [], wed: [], thu: [], fri: [], sat: [], sun: [] } },
      open24x7: true,
      contacts: [],
      documents: [],
      nearbyIds: [],
      reviewedBy: {},
      updatedAt: new Date().toISOString(),
      deleted: false,
    };
    await svc.saveDraftDoc(DATASET_ID, 'locations', loc as unknown as Record<string, unknown>, editorUid);

    // Step 3: add emergency contact
    await svc.saveDraftDoc(
      DATASET_ID,
      'emergency',
      {
        id: 'EMG-1',
        label: { en: 'Security', ta: 'பாதுகாப்பு' },
        phone: '+91 90000 00001',
        order: 1,
        icon: 'shield',
        deleted: false,
      },
      editorUid,
    );

    // Step 4: skip overrides via wizard/state
    await svc.saveWizardState(
      DATASET_ID,
      { skippedSteps: { overrides: true }, lastStep: 'situations' },
      editorUid,
    );

    // Step 5: add journeys for all 4 roles
    for (const role of USER_ROLES) {
      await svc.saveDraftDoc(
        DATASET_ID,
        'journeys',
        {
          role,
          title: { en: `${role} checklist`, ta: 'பட்டியல்' },
          steps: [{ order: 1, locationId: 'GATE-1' }],
          deleted: false,
        },
        editorUid,
      );
    }

    // Step 6: add 1 situation
    await svc.saveDraftDoc(
      DATASET_ID,
      'situations',
      {
        id: 'SIT-1',
        phrases: { en: ['where is gate'] },
        tags: ['gate'],
        locationIds: ['GATE-1'],
        isEmergency: false,
        deleted: false,
      },
      editorUid,
    );

    const preview1 = await loadFreshPublishPreview(db, DATASET_ID);
    const state1 = await svc.getWizardState(DATASET_ID);
    const comp1 = computeCompleteness({
      datasetId: DATASET_ID,
      config: preview1.draftConfig,
      locations: preview1.collected.active.locations,
      emergency: preview1.collected.active.emergency,
      overrides: preview1.collected.active.overrides,
      journeys: preview1.collected.active.journeys,
      situations: preview1.collected.active.situations,
      skippedSteps: state1.skippedSteps,
    });

    expect(state1.lastStep).toBe('situations');
    expect(comp1.percent).toBe(100);
    expect(comp1.issues).toEqual([]);
  }, 30000);
});

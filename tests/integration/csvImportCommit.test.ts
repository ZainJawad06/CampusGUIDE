// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  getDocs,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
} from 'firebase/firestore';
import { getApps as getAdminApps, initializeApp as initAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BUNDLE_TYPES } from '../../src/lib/publish';
import { commitCsvImportPreviews } from '../../src/data/csvImportWriter';
import { createFirestoreAdminService } from '../../src/data/firestoreAdminService';
import {
  CSV_FILE_TYPES,
  buildCsvImportSession,
  detectUploadedCsvFile,
  serializeDatasetToCsvTexts,
  type CsvFileType,
  type DatasetJsonInput,
} from '../../src/lib/csv';

const PROJECT_ID = 'demo-campusguide';
const DATASET_ID = 'csv-import-emu';

function parseHostPort(raw: string | undefined, fallbackHost: string, fallbackPort: number) {
  if (!raw) return { host: fallbackHost, port: fallbackPort };
  const [host = fallbackHost, portStr = String(fallbackPort)] = raw.split(':');
  return { host, port: Number(portStr) || fallbackPort };
}

function stripEmptyAndVolatile(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(stripEmptyAndVolatile);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      if (k === 'updatedAt' || k === 'updatedBy' || k === 'verifiedAt' || k === 'verifiedBy') {
        continue;
      }
      if (v === '' || v === undefined) continue;
      out[k] = stripEmptyAndVolatile(v);
    }
    return out;
  }
  return val;
}

describe('Emulator integration: CSV import writes drafts only and matches demo JSON', () => {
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

    const editorUser = await ensureUser('csv-ed@example.invalid', 'CSV Editor');
    editorUid = editorUser.uid;

    // Clean any leftover docs in DATASET_ID
    const dsRef = adminDb.collection('datasets').doc(DATASET_ID);
    const collections = await dsRef.listCollections();
    for (const col of collections) {
      const snap = await col.get();
      for (const docSnap of snap.docs) {
        await docSnap.ref.delete();
      }
    }

    const demoConfig = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), 'public/data/demo/config.json'), 'utf8'),
    );

    await dsRef.set({
      ...demoConfig,
      id: DATASET_ID,
      isDemo: true,
      status: 'draft',
      archived: false,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'csv-integration-test',
    });
    await dsRef
      .collection('draft_config')
      .doc('app')
      .set({
        ...demoConfig,
        id: DATASET_ID,
        isDemo: true,
        status: 'draft',
      });

    await adminDb.collection('admins').doc(editorUid).set({
      name: 'CSV Editor',
      email: 'csv-ed@example.invalid',
      active: true,
      isPlatformOwner: false,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'csv-integration-test',
    });
    await dsRef.collection('members').doc(editorUid).set({
      uid: editorUid,
      role: 'editor',
      name: 'CSV Editor',
      email: 'csv-ed@example.invalid',
      active: true,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: 'csv-integration-test',
    });

    const fsEndpoint = parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1', 8080);
    const authOrigin = `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`;

    clientApp = initializeApp(
      { apiKey: 'demo-key', authDomain: 'localhost', projectId: PROJECT_ID, appId: '1:1:web:csv' },
      'csv-import-client',
    );
    const auth = getAuth(clientApp);
    connectAuthEmulator(auth, authOrigin, { disableWarnings: true });
    const clientDb = initializeFirestore(clientApp, { localCache: memoryLocalCache() });
    connectFirestoreEmulator(clientDb, fsEndpoint.host, fsEndpoint.port);
    await signInWithEmailAndPassword(auth, 'csv-ed@example.invalid', 'password123');
  }, 30000);

  afterAll(async () => {
    if (clientApp) {
      await signOut(getAuth(clientApp)).catch(() => undefined);
      await deleteApp(clientApp).catch(() => undefined);
    }
  });

  it('imports demo CSVs into empty dataset drafts, leaves live_bundles/config untouched, and re-import detects unchanged', async () => {
    const demoDir = path.resolve(process.cwd(), 'public/data/demo');
    const demoConfig = JSON.parse(fs.readFileSync(path.join(demoDir, 'config.json'), 'utf8'));

    const uploaded = CSV_FILE_TYPES.map((ft, idx) => {
      const text = fs.readFileSync(path.join(demoDir, 'csv', `${ft}.csv`), 'utf8');
      return detectUploadedCsvFile(`f-${idx}`, `${ft}.csv`, Buffer.byteLength(text), text, false);
    });

    const session = buildCsvImportSession(uploaded, demoConfig, {});
    expect(session.pairingErrors).toEqual([]);
    expect(session.totalFileErrors).toBe(0);
    expect(session.totalRowErrors).toBe(0);

    const clientDb = getFirestore(clientApp);
    const commitRes = await commitCsvImportPreviews(
      DATASET_ID,
      session.previews,
      editorUid,
      clientDb,
    );
    expect(commitRes.failed).toBe(0);
    expect(commitRes.updated).toBe(0);
    expect(commitRes.created).toBeGreaterThan(0);

    const svc = createFirestoreAdminService(clientDb);
    const loadedDrafts: Record<string, unknown[]> = {};
    const draftWrappers: Record<string, Awaited<ReturnType<typeof svc.listDraftDocs>>> = {};

    for (const t of BUNDLE_TYPES) {
      const wrappers = await svc.listDraftDocs(DATASET_ID, t);
      draftWrappers[t] = wrappers;
      loadedDrafts[t] = wrappers.map((w) => w.data);

      const expectedJson = JSON.parse(
        fs.readFileSync(path.join(demoDir, `${t}.json`), 'utf8'),
      ) as unknown[];
      const sortByKey = (arr: unknown[]) =>
        [...arr].sort((a, b) => {
          const ka = String(
            (a as Record<string, unknown>).id ?? (a as Record<string, unknown>).role,
          );
          const kb = String(
            (b as Record<string, unknown>).id ?? (b as Record<string, unknown>).role,
          );
          return ka.localeCompare(kb);
        });

      expect(sortByKey(stripEmptyAndVolatile(loadedDrafts[t]) as unknown[])).toEqual(
        sortByKey(stripEmptyAndVolatile(expectedJson) as unknown[]),
      );
    }

    // Live bundles & live config/app must stay empty/untouched
    const liveBundlesSnap = await getDocs(
      collection(clientDb, 'datasets', DATASET_ID, 'live_bundles'),
    );
    expect(liveBundlesSnap.size).toBe(0);
    const liveCfgSnap = await getDocs(collection(clientDb, 'datasets', DATASET_ID, 'config'));
    expect(liveCfgSnap.size).toBe(0);

    // Export from saved drafts and re-import -> every row must be unchanged
    const exportedCsvs = serializeDatasetToCsvTexts(loadedDrafts as unknown as DatasetJsonInput, {
      timeZone: demoConfig.timezone,
    });
    const reUploaded = (Object.keys(exportedCsvs) as CsvFileType[]).map((ft, idx) =>
      detectUploadedCsvFile(
        `re-${idx}`,
        `${ft}.csv`,
        Buffer.byteLength(exportedCsvs[ft]),
        exportedCsvs[ft],
        false,
      ),
    );
    const reSession = buildCsvImportSession(reUploaded, demoConfig, draftWrappers);
    for (const preview of reSession.previews) {
      expect(preview.counts.new, `${preview.type} new`).toBe(0);
      expect(preview.counts.update, `${preview.type} update`).toBe(0);
      expect(preview.counts.error, `${preview.type} error`).toBe(0);
      expect(preview.counts.unchanged, `${preview.type} unchanged`).toBeGreaterThan(0);
    }
  }, 30000);
});

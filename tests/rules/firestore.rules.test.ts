// @vitest-environment node
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-campusguide-rules';

let testEnv: RulesTestEnvironment;

function parseHostPort(raw: string | undefined, fallbackHost: string, fallbackPort: number) {
  if (!raw) return { host: fallbackHost, port: fallbackPort };
  const [host = fallbackHost, portStr = String(fallbackPort)] = raw.split(':');
  return { host, port: Number(portStr) || fallbackPort };
}

async function seedBaseData(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();

    // Admins
    await setDoc(doc(db, 'admins/owner-1'), {
      name: 'Platform Owner',
      email: 'owner@example.invalid',
      active: true,
      isPlatformOwner: true,
      createdAt: serverTimestamp(),
      createdBy: 'bootstrap',
    });
    await setDoc(doc(db, 'admins/sup-a'), {
      name: 'Supervisor A',
      email: 'sup-a@example.invalid',
      active: true,
      isPlatformOwner: false,
      createdAt: serverTimestamp(),
      createdBy: 'owner-1',
    });
    await setDoc(doc(db, 'admins/ed-a'), {
      name: 'Editor A',
      email: 'ed-a@example.invalid',
      active: true,
      isPlatformOwner: false,
      createdAt: serverTimestamp(),
      createdBy: 'sup-a',
    });
    await setDoc(doc(db, 'admins/ed-b'), {
      name: 'Editor B',
      email: 'ed-b@example.invalid',
      active: true,
      isPlatformOwner: false,
      createdAt: serverTimestamp(),
      createdBy: 'owner-1',
    });
    await setDoc(doc(db, 'admins/inactive-admin'), {
      name: 'Inactive Admin',
      email: 'inactive@example.invalid',
      active: false,
      isPlatformOwner: false,
      createdAt: serverTimestamp(),
      createdBy: 'owner-1',
    });
    await setDoc(doc(db, 'admins/inactive-member-user'), {
      name: 'Inactive Member User',
      email: 'inactivemem@example.invalid',
      active: true,
      isPlatformOwner: false,
      createdAt: serverTimestamp(),
      createdBy: 'owner-1',
    });

    // Datasets: ds-a (demo) and ds-b (tiny sample)
    for (const [id, isDemo] of [
      ['ds-a', true],
      ['ds-b', false],
    ] as const) {
      await setDoc(doc(db, `datasets/${id}`), {
        id,
        name: { en: `Campus ${id}` },
        isDemo,
        status: 'active',
        languages: ['en'],
        defaultLanguage: 'en',
        timezone: 'Asia/Kolkata',
        supervisor: {
          name: 'Sup',
          role: 'Supervisor',
          email: 'sup@example.invalid',
          phone: '+91 00000 00000',
        },
        qrBaseUrl: `https://example.invalid/c/${id}/l/`,
        createdAt: serverTimestamp(),
        createdBy: 'owner-1',
      });
      await setDoc(doc(db, `datasets/${id}/config/app`), {
        id,
        name: { en: `Campus ${id}` },
        isDemo,
        status: 'active',
        languages: ['en'],
        defaultLanguage: 'en',
        timezone: 'Asia/Kolkata',
        supervisor: {
          name: 'Sup',
          role: 'Supervisor',
          email: 'sup@example.invalid',
          phone: '+91 00000 00000',
        },
        qrBaseUrl: `https://example.invalid/c/${id}/l/`,
      });
      await setDoc(doc(db, `datasets/${id}/live_bundles/locations`), {
        datasetId: id,
        type: 'locations',
        version: 1,
        schemaVersion: 1,
        publishedAt: serverTimestamp(),
        publishedBy: { uid: 'owner-1', name: 'Platform Owner' },
        count: 0,
        items: [],
      });
      await setDoc(doc(db, `datasets/${id}/draft_locations/GATE-1`), {
        id: 'GATE-1',
        name: { en: 'Gate 1' },
        deleted: false,
      });
    }

    // Members
    await setDoc(doc(db, 'datasets/ds-a/members/sup-a'), {
      uid: 'sup-a',
      role: 'supervisor',
      name: 'Supervisor A',
      email: 'sup-a@example.invalid',
      active: true,
      createdAt: serverTimestamp(),
      createdBy: 'owner-1',
    });
    await setDoc(doc(db, 'datasets/ds-a/members/ed-a'), {
      uid: 'ed-a',
      role: 'editor',
      name: 'Editor A',
      email: 'ed-a@example.invalid',
      active: true,
      createdAt: serverTimestamp(),
      createdBy: 'sup-a',
    });
    await setDoc(doc(db, 'datasets/ds-b/members/ed-b'), {
      uid: 'ed-b',
      role: 'editor',
      name: 'Editor B',
      email: 'ed-b@example.invalid',
      active: true,
      createdAt: serverTimestamp(),
      createdBy: 'owner-1',
    });
    await setDoc(doc(db, 'datasets/ds-a/members/inactive-admin'), {
      uid: 'inactive-admin',
      role: 'supervisor',
      name: 'Inactive Admin',
      email: 'inactive@example.invalid',
      active: true,
      createdAt: serverTimestamp(),
      createdBy: 'owner-1',
    });
    await setDoc(doc(db, 'datasets/ds-a/members/inactive-member-user'), {
      uid: 'inactive-member-user',
      role: 'editor',
      name: 'Inactive Member User',
      email: 'inactivemem@example.invalid',
      active: false,
      createdAt: serverTimestamp(),
      createdBy: 'owner-1',
    });

    // Existing feedback & search_log & publish_log in ds-a
    await setDoc(doc(db, 'datasets/ds-a/feedback/fb-1'), {
      type: 'wrong_timing',
      locationId: 'GATE-1',
      lang: 'en',
      message: 'Gate timing changed',
      status: 'new',
      createdAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'datasets/ds-a/search_log/sl-1'), {
      query: 'xerox shop',
      lang: 'en',
      createdAt: serverTimestamp(),
      count: 1,
    });
    await setDoc(doc(db, 'datasets/ds-a/publish_log/pl-1'), {
      publishedAt: serverTimestamp(),
      publishedBy: { uid: 'owner-1', name: 'Platform Owner' },
      versions: { locations: 1 },
    });
  });
}

describe('Firestore security rules', () => {
  beforeAll(async () => {
    const rules = await fs.readFile(path.resolve(process.cwd(), 'firestore.rules'), 'utf-8');
    const { host, port } = parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1', 8080);
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: { rules, host, port },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedBaseData();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  describe('anonymous access', () => {
    it('reads datasets, config, and live_bundles only; cannot read admin collections', async () => {
      const db = testEnv.unauthenticatedContext().firestore();
      await assertSucceeds(getDoc(doc(db, 'datasets/ds-a')));
      await assertSucceeds(getDoc(doc(db, 'datasets/ds-a/config/app')));
      await assertSucceeds(getDoc(doc(db, 'datasets/ds-a/live_bundles/locations')));

      await assertFails(getDoc(doc(db, 'datasets/ds-a/draft_locations/GATE-1')));
      await assertFails(getDoc(doc(db, 'datasets/ds-a/members/ed-a')));
      await assertFails(getDoc(doc(db, 'admins/ed-a')));
      await assertFails(getDoc(doc(db, 'datasets/ds-a/feedback/fb-1')));
      await assertFails(getDoc(doc(db, 'datasets/ds-a/search_log/sl-1')));
      await assertFails(getDoc(doc(db, 'datasets/ds-a/publish_log/pl-1')));
    });

    it('creates valid feedback and rejects invalid feedback', async () => {
      const db = testEnv.unauthenticatedContext().firestore();

      await assertSucceeds(
        setDoc(doc(collection(db, 'datasets/ds-a/feedback')), {
          type: 'wrong_timing',
          locationId: 'GATE-1',
          lang: 'en',
          message: 'Library closes at 5pm',
          status: 'new',
          createdAt: serverTimestamp(),
        }),
      );

      // Too long message (> 300 chars)
      await assertFails(
        setDoc(doc(collection(db, 'datasets/ds-a/feedback')), {
          type: 'other',
          lang: 'en',
          message: 'x'.repeat(301),
          status: 'new',
          createdAt: serverTimestamp(),
        }),
      );

      // Unknown feedback type
      await assertFails(
        setDoc(doc(collection(db, 'datasets/ds-a/feedback')), {
          type: 'spam_type',
          lang: 'en',
          message: 'hello',
          status: 'new',
          createdAt: serverTimestamp(),
        }),
      );

      // Wrong initial status
      await assertFails(
        setDoc(doc(collection(db, 'datasets/ds-a/feedback')), {
          type: 'other',
          lang: 'en',
          message: 'hello',
          status: 'fixed',
          createdAt: serverTimestamp(),
        }),
      );

      // Extra key
      await assertFails(
        setDoc(doc(collection(db, 'datasets/ds-a/feedback')), {
          type: 'other',
          lang: 'en',
          message: 'hello',
          status: 'new',
          createdAt: serverTimestamp(),
          extra: 'not-allowed',
        }),
      );

      // Non-existent dataset
      await assertFails(
        setDoc(doc(collection(db, 'datasets/missing-ds/feedback')), {
          type: 'other',
          lang: 'en',
          message: 'hello',
          status: 'new',
          createdAt: serverTimestamp(),
        }),
      );

      // Missing serverTimestamp createdAt (client timestamp rejected)
      await assertFails(
        setDoc(doc(collection(db, 'datasets/ds-a/feedback')), {
          type: 'other',
          lang: 'en',
          message: 'hello',
          status: 'new',
          createdAt: new Date().toISOString(),
        }),
      );

      // Cannot update or delete feedback
      await assertFails(updateDoc(doc(db, 'datasets/ds-a/feedback/fb-1'), { status: 'reviewed' }));
      await assertFails(deleteDoc(doc(db, 'datasets/ds-a/feedback/fb-1')));
    });

    it('creates valid search_log and rejects invalid/update/delete', async () => {
      const db = testEnv.unauthenticatedContext().firestore();

      await assertSucceeds(
        setDoc(doc(collection(db, 'datasets/ds-a/search_log')), {
          query: 'lost id card',
          lang: 'en',
          createdAt: serverTimestamp(),
          count: 1,
        }),
      );

      await assertFails(
        setDoc(doc(collection(db, 'datasets/ds-a/search_log')), {
          query: 'lost id card',
          lang: 'en',
          createdAt: serverTimestamp(),
          count: 5,
        }),
      );

      await assertFails(updateDoc(doc(db, 'datasets/ds-a/search_log/sl-1'), { count: 2 }));
      await assertFails(deleteDoc(doc(db, 'datasets/ds-a/search_log/sl-1')));
    });
  });

  describe('editor permissions and dataset isolation', () => {
    it('allows editor of ds-a to manage drafts of ds-a only, not publish or touch ds-b', async () => {
      const db = testEnv.authenticatedContext('ed-a').firestore();

      // Own drafts succeed
      await assertSucceeds(
        setDoc(doc(db, 'datasets/ds-a/draft_locations/LIB-MAIN'), {
          id: 'LIB-MAIN',
          name: { en: 'Main Library' },
          deleted: false,
        }),
      );
      await assertSucceeds(
        setDoc(doc(db, 'datasets/ds-a/draft_journeys/student'), {
          role: 'student',
          title: { en: 'Student Checklist' },
          steps: [{ order: 1, locationId: 'GATE-1' }],
        }),
      );

      // Cannot forge verifiedAt/verifiedBy or mismatched id in draft
      await assertFails(
        setDoc(doc(db, 'datasets/ds-a/draft_locations/LIB-2'), {
          id: 'LIB-2',
          verifiedAt: '2026-12-08T00:00:00.000Z',
        }),
      );
      await assertFails(
        setDoc(doc(db, 'datasets/ds-a/draft_locations/LIB-2'), {
          id: 'WRONG-ID',
        }),
      );

      // Cannot write live_bundles or config/app
      await assertFails(
        setDoc(doc(db, 'datasets/ds-a/live_bundles/locations'), {
          datasetId: 'ds-a',
          type: 'locations',
          version: 2,
          publishedAt: serverTimestamp(),
          items: [],
        }),
      );
      await assertFails(
        updateDoc(doc(db, 'datasets/ds-a/config/app'), {
          qrBaseUrl: 'https://evil.example/',
        }),
      );

      // Cannot touch ds-b
      await assertFails(getDoc(doc(db, 'datasets/ds-b/draft_locations/GATE-1')));
      await assertFails(
        setDoc(doc(db, 'datasets/ds-b/draft_locations/NEW-LOC'), {
          id: 'NEW-LOC',
        }),
      );

      // Cannot write members
      await assertFails(
        setDoc(doc(db, 'datasets/ds-a/members/new-ed'), {
          uid: 'new-ed',
          role: 'editor',
          active: true,
        }),
      );

      // Feedback: can update status only; changing message rejected; cannot delete feedback
      await assertSucceeds(
        updateDoc(doc(db, 'datasets/ds-a/feedback/fb-1'), {
          status: 'reviewed',
          statusUpdatedAt: serverTimestamp(),
          statusUpdatedBy: 'ed-a',
        }),
      );
      await assertFails(
        updateDoc(doc(db, 'datasets/ds-a/feedback/fb-1'), {
          status: 'fixed',
          message: 'Tampered',
        }),
      );
      await assertFails(deleteDoc(doc(db, 'datasets/ds-a/feedback/fb-1')));

      // Search log: can delete
      await assertSucceeds(deleteDoc(doc(db, 'datasets/ds-a/search_log/sl-1')));

      // Collection-group read of own memberships succeeds
      await assertSucceeds(
        getDocs(query(collectionGroup(db, 'members'), where('uid', '==', 'ed-a'))),
      );
    });

    it('isolates ds-b editor from ds-a', async () => {
      const dbB = testEnv.authenticatedContext('ed-b').firestore();
      await assertFails(getDoc(doc(dbB, 'datasets/ds-a/draft_locations/GATE-1')));
      await assertFails(setDoc(doc(dbB, 'datasets/ds-a/draft_locations/GATE-2'), { id: 'GATE-2' }));
      await assertSucceeds(
        setDoc(doc(dbB, 'datasets/ds-b/draft_locations/GATE-2'), { id: 'GATE-2' }),
      );
    });
  });

  describe('supervisor permissions and publish transaction limits', () => {
    it('allows supervisor of ds-a to publish ds-a (including 9-doc batch) and manage editors only', async () => {
      const db = testEnv.authenticatedContext('sup-a').firestore();

      // Full multi-doc Publish batch (7 bundles + config/app + publish_log = 9 docs)
      // Verifies get()/exists() stays within Firestore per-transaction access-call limits.
      const batch = writeBatch(db);
      for (const type of [
        'locations',
        'journeys',
        'situations',
        'ambiguity',
        'notices',
        'emergency',
        'overrides',
      ]) {
        const nextVer = type === 'locations' ? 2 : 1;
        batch.set(doc(db, `datasets/ds-a/live_bundles/${type}`), {
          datasetId: 'ds-a',
          type,
          version: nextVer,
          schemaVersion: 1,
          publishedAt: serverTimestamp(),
          publishedBy: { uid: 'sup-a', name: 'Supervisor A' },
          count: 0,
          items: [],
        });
      }
      batch.set(doc(db, 'datasets/ds-a/config/app'), {
        id: 'ds-a',
        name: { en: 'Campus ds-a' },
        isDemo: true,
        status: 'active',
        languages: ['en'],
        defaultLanguage: 'en',
        timezone: 'Asia/Kolkata',
        supervisor: {
          name: 'Supervisor A',
          role: 'Supervisor',
          email: 'sup-a@example.invalid',
          phone: '+91 00000 00000',
        },
        qrBaseUrl: 'https://example.invalid/c/ds-a/l/',
      });
      batch.set(doc(collection(db, 'datasets/ds-a/publish_log')), {
        publishedAt: serverTimestamp(),
        publishedBy: { uid: 'sup-a', name: 'Supervisor A' },
        versions: { locations: 2 },
      });
      await assertSucceeds(batch.commit());

      // Cannot publish ds-b
      await assertFails(
        setDoc(doc(db, 'datasets/ds-b/live_bundles/locations'), {
          datasetId: 'ds-b',
          type: 'locations',
          version: 2,
          schemaVersion: 1,
          publishedAt: serverTimestamp(),
          publishedBy: { uid: 'sup-a', name: 'Supervisor A' },
          count: 0,
          items: [],
        }),
      );

      // Can create new non-owner admins doc + editor member in ds-a
      await assertSucceeds(
        setDoc(doc(db, 'admins/new-ed-2'), {
          name: 'New Editor 2',
          email: 'new-ed-2@example.invalid',
          active: true,
          isPlatformOwner: false,
          createdForDataset: 'ds-a',
          createdAt: serverTimestamp(),
          createdBy: 'sup-a',
        }),
      );
      await assertSucceeds(
        setDoc(doc(db, 'datasets/ds-a/members/new-ed-2'), {
          uid: 'new-ed-2',
          role: 'editor',
          name: 'New Editor 2',
          email: 'new-ed-2@example.invalid',
          active: true,
          createdAt: serverTimestamp(),
          createdBy: 'sup-a',
        }),
      );

      // Cannot update admins doc, cannot promote self, cannot create supervisor member
      await assertFails(updateDoc(doc(db, 'admins/ed-a'), { active: false }));
      await assertFails(
        setDoc(doc(db, 'datasets/ds-a/members/new-sup'), {
          uid: 'new-sup',
          role: 'supervisor',
          name: 'New Sup',
          email: 'new-sup@example.invalid',
          active: true,
        }),
      );
      await assertFails(updateDoc(doc(db, 'datasets/ds-a/members/sup-a'), { role: 'editor' }));

      // Cannot edit dataset settings
      await assertFails(updateDoc(doc(db, 'datasets/ds-a'), { status: 'draft' }));

      // Can delete feedback spam
      await assertSucceeds(deleteDoc(doc(db, 'datasets/ds-a/feedback/fb-1')));
    });
  });

  describe('platform owner and lockouts', () => {
    it('allows platform owner to create datasets, edit settings, manage members, and publish anywhere', async () => {
      const db = testEnv.authenticatedContext('owner-1').firestore();

      await assertSucceeds(
        setDoc(doc(db, 'datasets/new-campus'), {
          id: 'new-campus',
          name: { en: 'New Campus' },
          isDemo: false,
          status: 'draft',
          languages: ['en'],
          defaultLanguage: 'en',
          timezone: 'Asia/Kolkata',
          supervisor: {
            name: 'Lead',
            role: 'Lead',
            email: 'lead@example.invalid',
            phone: '+91 00000 00001',
          },
          qrBaseUrl: 'https://example.invalid/c/new-campus/l/',
          createdAt: serverTimestamp(),
          createdBy: 'owner-1',
        }),
      );

      // Reserved dataset id rejected
      await assertFails(
        setDoc(doc(db, 'datasets/admin'), {
          id: 'admin',
          name: { en: 'Reserved' },
          isDemo: false,
          status: 'draft',
          languages: ['en'],
          defaultLanguage: 'en',
        }),
      );

      // Immutable id on update
      await assertFails(updateDoc(doc(db, 'datasets/ds-a'), { id: 'renamed' }));
      await assertSucceeds(updateDoc(doc(db, 'datasets/ds-a'), { status: 'draft' }));

      // Can add supervisor member and publish ds-b
      await assertSucceeds(
        setDoc(doc(db, 'datasets/ds-b/members/sup-b'), {
          uid: 'sup-b',
          role: 'supervisor',
          name: 'Sup B',
          email: 'sup-b@example.invalid',
          active: true,
        }),
      );
      await assertSucceeds(
        setDoc(doc(db, 'datasets/ds-b/live_bundles/locations'), {
          datasetId: 'ds-b',
          type: 'locations',
          version: 2,
          schemaVersion: 1,
          publishedAt: serverTimestamp(),
          publishedBy: { uid: 'owner-1', name: 'Platform Owner' },
          count: 0,
          items: [],
        }),
      );
    });

    it('locks out inactive admin, inactive member, and users without an admins doc', async () => {
      const inactiveAdminDb = testEnv.authenticatedContext('inactive-admin').firestore();
      await assertFails(getDoc(doc(inactiveAdminDb, 'datasets/ds-a/draft_locations/GATE-1')));
      await assertFails(
        setDoc(doc(inactiveAdminDb, 'datasets/ds-a/live_bundles/locations'), {
          datasetId: 'ds-a',
          type: 'locations',
          version: 2,
          publishedAt: serverTimestamp(),
          items: [],
        }),
      );
      await assertFails(
        getDocs(
          query(collectionGroup(inactiveAdminDb, 'members'), where('uid', '==', 'inactive-admin')),
        ),
      );

      const inactiveMemDb = testEnv.authenticatedContext('inactive-member-user').firestore();
      await assertFails(getDoc(doc(inactiveMemDb, 'datasets/ds-a/draft_locations/GATE-1')));
      await assertFails(
        setDoc(doc(inactiveMemDb, 'datasets/ds-a/draft_locations/X-1'), { id: 'X-1' }),
      );

      const unknownDb = testEnv.authenticatedContext('no-admin-doc').firestore();
      // Reading own missing admins doc is allowed (returns non-existent so client signs out)
      await assertSucceeds(getDoc(doc(unknownDb, 'admins/no-admin-doc')));
      // Reading another admin, writing own admins doc, or touching any dataset admin collection fails
      await assertFails(getDoc(doc(unknownDb, 'admins/ed-a')));
      await assertFails(
        setDoc(doc(unknownDb, 'admins/no-admin-doc'), {
          name: 'Hacker',
          email: 'hacker@example.invalid',
          active: true,
          isPlatformOwner: true,
        }),
      );
      await assertFails(getDoc(doc(unknownDb, 'datasets/ds-a/draft_locations/GATE-1')));
      await assertFails(getDoc(doc(unknownDb, 'datasets/ds-a/feedback/fb-1')));
      await assertFails(
        getDocs(query(collectionGroup(unknownDb, 'members'), where('uid', '==', 'no-admin-doc'))),
      );
    });

    it('prevents Platform Owner self-lockout and self-deletion', async () => {
      const ownerDb = testEnv.authenticatedContext('owner-1').firestore();
      await assertFails(
        updateDoc(doc(ownerDb, 'admins/owner-1'), { active: false, isPlatformOwner: true }),
      );
      await assertFails(
        updateDoc(doc(ownerDb, 'admins/owner-1'), { active: true, isPlatformOwner: false }),
      );
      await assertFails(deleteDoc(doc(ownerDb, 'admins/owner-1')));
      await assertSucceeds(
        updateDoc(doc(ownerDb, 'admins/owner-1'), {
          active: true,
          isPlatformOwner: true,
          name: 'Platform Owner Updated',
        }),
      );
    });

    it('blocks non-owners from activating archived dataset config and protects draft_config and wizard', async () => {
      const ownerDb = testEnv.authenticatedContext('owner-1').firestore();
      const supDb = testEnv.authenticatedContext('sup-a').firestore();
      const edDb = testEnv.authenticatedContext('ed-a').firestore();

      // Archive ds-a as Platform Owner
      await assertSucceeds(updateDoc(doc(ownerDb, 'datasets/ds-a'), { archived: true }));

      // Supervisor cannot reactivate config/app while archived
      await assertFails(
        setDoc(doc(supDb, 'datasets/ds-a/config/app'), {
          id: 'ds-a',
          status: 'active',
        }),
      );

      // draft_config: editor cannot mutate protected fields; cannot delete
      await assertSucceeds(
        setDoc(doc(edDb, 'datasets/ds-a/draft_config/app'), {
          id: 'ds-a',
          isDemo: false,
          status: 'active',
          languages: ['en', 'kn'],
          timezone: 'Asia/Kolkata',
        }),
      );
      await assertFails(setDoc(doc(edDb, 'datasets/ds-a/draft_config/other'), { id: 'ds-a' }));
      await assertFails(
        updateDoc(doc(edDb, 'datasets/ds-a/draft_config/app'), { status: 'draft' }),
      );
      await assertFails(deleteDoc(doc(edDb, 'datasets/ds-a/draft_config/app')));

      // wizard: editor can read/create/update 'state', cannot write other docIds or delete
      await assertSucceeds(
        setDoc(doc(edDb, 'datasets/ds-a/wizard/state'), { lastStep: 1, skipped: [] }),
      );
      await assertFails(setDoc(doc(edDb, 'datasets/ds-a/wizard/other'), { lastStep: 1 }));
      await assertFails(deleteDoc(doc(edDb, 'datasets/ds-a/wizard/state')));
    });
  });
});

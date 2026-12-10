import {
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore';
import type { WizardState } from '../lib/completeness/computeCompleteness';
import { getFirebaseDb } from '../lib/firebase/client';
import { decodeFirestoreDoc, encodeFirestoreDoc } from '../lib/firebase/firestoreCodec';
import { getDraftItemId } from '../lib/publish';
import type { DraftContentType } from './adminService';
import {
  AdminRecordSchema,
  DatasetConfigSchema,
  DatasetMemberSchema,
  FeedbackStatusSchema,
  isValidNewDatasetId,
  type AdminRecord,
  type DatasetMember,
  type DatasetMemberRole,
} from './schemas';
import type { DatasetConfig, Feedback, FeedbackStatus, SearchLogEntry } from './types';

export interface DatasetSettingRecord extends DatasetConfig {
  archived?: boolean;
  createdAt?: string;
  createdBy?: string;
}

export interface StoredFeedback extends Feedback {
  docId: string;
  statusUpdatedAt?: string;
  statusUpdatedBy?: string;
}

export interface StoredSearchLog extends SearchLogEntry {
  docId: string;
}

export interface PublishLogRecord {
  docId: string;
  datasetId: string;
  versions: Record<string, number>;
  counts: Record<string, number>;
  warningsAccepted: number;
  publishedBy: { uid: string; name: string };
  publishedAt: string;
}

export interface DraftRecordWrapper<T = Record<string, unknown>> {
  docId: string;
  data: T;
  deleted: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

function toIso(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val;
  if (typeof (val as Timestamp).toDate === 'function') {
    return (val as Timestamp).toDate().toISOString();
  }
  return '';
}

export function createFirestoreAdminService(injectedDb?: Firestore) {
  const db = () => injectedDb ?? getFirebaseDb();

  return {
    async getAdminRecord(uid: string): Promise<AdminRecord | null> {
      const snap = await getDocFromServer(doc(db(), 'admins', uid));
      if (!snap.exists()) return null;
      return AdminRecordSchema.parse({ uid: snap.id, ...snap.data() });
    },

    async listOwnMemberships(uid: string): Promise<DatasetMember[]> {
      const snap = await getDocsFromServer(
        query(collectionGroup(db(), 'members'), where('uid', '==', uid)),
      );
      const result: DatasetMember[] = [];
      for (const d of snap.docs) {
        const datasetId = d.ref.parent.parent?.id ?? '';
        if (!datasetId) continue;
        const parsed = DatasetMemberSchema.safeParse({
          ...d.data(),
          uid: d.id,
          datasetId,
        });
        if (parsed.success) {
          result.push(parsed.data);
        }
      }
      return result;
    },

    async listAllDatasets(): Promise<DatasetSettingRecord[]> {
      const snap = await getDocsFromServer(collection(db(), 'datasets'));
      const out: DatasetSettingRecord[] = [];
      for (const d of snap.docs) {
        const raw = d.data() as Record<string, unknown>;
        const parsed = DatasetConfigSchema.safeParse(raw);
        if (parsed.success) {
          out.push({
            ...parsed.data,
            archived: raw.archived === true,
            createdAt: toIso(raw.createdAt),
            createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : undefined,
          });
        }
      }
      return out.sort((a, b) => a.id.localeCompare(b.id));
    },

    async listDatasetsByIds(ids: readonly string[]): Promise<DatasetSettingRecord[]> {
      if (ids.length === 0) return [];
      const docs = await Promise.all(ids.map((id) => getDocFromServer(doc(db(), 'datasets', id))));
      const out: DatasetSettingRecord[] = [];
      for (const d of docs) {
        if (!d.exists()) continue;
        const raw = d.data() as Record<string, unknown>;
        const parsed = DatasetConfigSchema.safeParse(raw);
        if (parsed.success) {
          out.push({
            ...parsed.data,
            archived: raw.archived === true,
            createdAt: toIso(raw.createdAt),
            createdBy: typeof raw.createdBy === 'string' ? raw.createdBy : undefined,
          });
        }
      }
      return out.sort((a, b) => a.id.localeCompare(b.id));
    },

    async createDataset(config: DatasetConfig, actorUid: string): Promise<void> {
      if (!isValidNewDatasetId(config.id)) {
        throw new Error(
          `Invalid or reserved dataset id "${config.id}". Use 3-30 lowercase letters, digits, or hyphens.`,
        );
      }
      const valid = DatasetConfigSchema.parse(config);
      const dsRef = doc(db(), 'datasets', valid.id);
      const existing = await getDocFromServer(dsRef);
      if (existing.exists()) {
        throw new Error(`Dataset "${valid.id}" already exists.`);
      }

      await setDoc(dsRef, {
        ...valid,
        archived: false,
        createdAt: serverTimestamp(),
        createdBy: actorUid,
      });

      await setDoc(doc(db(), 'datasets', valid.id, 'draft_config', 'app'), {
        ...valid,
        updatedAt: new Date().toISOString(),
        updatedBy: actorUid,
      });
    },

    async updateDatasetSettings(config: DatasetConfig, archived = false): Promise<void> {
      const valid = DatasetConfigSchema.parse(config);
      const effectiveStatus = archived ? 'draft' : valid.status;
      const effectiveConfig: DatasetConfig = { ...valid, status: effectiveStatus };
      const datasetRef = doc(db(), 'datasets', valid.id);
      const draftConfigRef = doc(db(), 'datasets', valid.id, 'draft_config', 'app');
      const liveConfigRef = doc(db(), 'datasets', valid.id, 'config', 'app');

      await runTransaction(db(), async (tx) => {
        const [draftSnap, liveSnap] = await Promise.all([
          tx.get(draftConfigRef),
          tx.get(liveConfigRef),
        ]);

        tx.update(datasetRef, {
          name: effectiveConfig.name,
          isDemo: effectiveConfig.isDemo,
          status: effectiveStatus,
          archived,
          languages: effectiveConfig.languages,
          defaultLanguage: effectiveConfig.defaultLanguage,
          timezone: effectiveConfig.timezone,
          supervisor: effectiveConfig.supervisor,
          qrBaseUrl: effectiveConfig.qrBaseUrl,
        });

        if (draftSnap.exists()) {
          tx.set(
            draftConfigRef,
            { ...effectiveConfig, updatedAt: new Date().toISOString() },
            { merge: true },
          );
        }

        if (liveSnap.exists() && (archived || effectiveStatus === 'draft')) {
          tx.update(liveConfigRef, { status: 'draft' });
        }
      });
    },

    async listAllAdmins(): Promise<AdminRecord[]> {
      const snap = await getDocsFromServer(collection(db(), 'admins'));
      return snap.docs
        .map((d) => AdminRecordSchema.parse({ uid: d.id, ...d.data() }))
        .sort((a, b) => a.email.localeCompare(b.email));
    },

    async upsertAdminByOwner(
      input: {
        uid: string;
        name: string;
        email: string;
        active: boolean;
        isPlatformOwner: boolean;
      },
      actorUid: string,
    ): Promise<void> {
      const ref = doc(db(), 'admins', input.uid.trim());
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, {
          name: input.name.trim(),
          email: input.email.trim(),
          active: input.active,
          isPlatformOwner: input.isPlatformOwner,
        });
      } else {
        await setDoc(ref, {
          name: input.name.trim(),
          email: input.email.trim(),
          active: input.active,
          isPlatformOwner: input.isPlatformOwner,
          createdAt: serverTimestamp(),
          createdBy: actorUid,
        });
      }
    },

    async setAdminActive(uid: string, active: boolean): Promise<void> {
      await updateDoc(doc(db(), 'admins', uid), { active });
    },

    async listDatasetMembers(datasetId: string): Promise<DatasetMember[]> {
      const snap = await getDocsFromServer(collection(db(), 'datasets', datasetId, 'members'));
      return snap.docs
        .map((d) =>
          DatasetMemberSchema.parse({
            ...d.data(),
            uid: d.id,
            datasetId,
          }),
        )
        .sort((a, b) => a.email.localeCompare(b.email));
    },

    async addDatasetMember(
      datasetId: string,
      input: { uid: string; name: string; email: string; role: DatasetMemberRole; active: boolean },
      actorUid: string,
      actorIsPlatformOwner: boolean,
    ): Promise<void> {
      const uid = input.uid.trim();
      const adminRef = doc(db(), 'admins', uid);

      // Platform owner can read/create any admin; Supervisor creates admins/{uid} only if it doesn't exist
      // (Supervisor cannot update existing admins/{uid} per rules).
      if (actorIsPlatformOwner) {
        const existingAdmin = await getDoc(adminRef);
        if (!existingAdmin.exists()) {
          await setDoc(adminRef, {
            name: input.name.trim(),
            email: input.email.trim(),
            active: true,
            isPlatformOwner: false,
            createdAt: serverTimestamp(),
            createdBy: actorUid,
          });
        }
      } else {
        try {
          await setDoc(adminRef, {
            name: input.name.trim(),
            email: input.email.trim(),
            active: true,
            isPlatformOwner: false,
            createdForDataset: datasetId,
            createdAt: serverTimestamp(),
            createdBy: actorUid,
          });
        } catch (err) {
          // If admins/{uid} already exists, Supervisor create fails with permission-denied; re-throw anything else.
          if ((err as { code?: string })?.code !== 'permission-denied') {
            throw err;
          }
        }
      }

      const memberRef = doc(db(), 'datasets', datasetId, 'members', uid);
      const existingMember = await getDoc(memberRef);
      if (existingMember.exists()) {
        await updateDoc(memberRef, {
          uid,
          role: input.role,
          name: input.name.trim(),
          email: input.email.trim(),
          active: input.active,
        });
      } else {
        await setDoc(memberRef, {
          uid,
          role: input.role,
          name: input.name.trim(),
          email: input.email.trim(),
          active: input.active,
          createdAt: serverTimestamp(),
          createdBy: actorUid,
        });
      }
    },

    async setMemberActive(datasetId: string, uid: string, active: boolean): Promise<void> {
      await updateDoc(doc(db(), 'datasets', datasetId, 'members', uid), { active });
    },

    // Draft Config
    async getDraftConfig(
      datasetId: string,
    ): Promise<{ config: DatasetConfig; updatedAt?: string; updatedBy?: string } | null> {
      const snap = await getDocFromServer(doc(db(), 'datasets', datasetId, 'draft_config', 'app'));
      if (!snap.exists()) {
        // Fallback to dataset root doc if draft_config hasn't been created yet
        const dsSnap = await getDocFromServer(doc(db(), 'datasets', datasetId));
        if (!dsSnap.exists()) return null;
        return { config: DatasetConfigSchema.parse(dsSnap.data()) };
      }
      const raw = snap.data() as Record<string, unknown>;
      const updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined;
      const updatedBy = typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined;
      return {
        config: DatasetConfigSchema.parse(raw),
        updatedAt,
        updatedBy,
      };
    },

    async saveDraftConfig(
      datasetId: string,
      config: DatasetConfig,
      actorUid: string,
      expectedUpdatedAt?: string,
    ): Promise<string> {
      const valid = DatasetConfigSchema.parse(config);
      const ref = doc(db(), 'datasets', datasetId, 'draft_config', 'app');
      const nextUpdatedAt = new Date().toISOString();

      await runTransaction(db(), async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists() && expectedUpdatedAt) {
          const serverUpdatedAt = (snap.data() as { updatedAt?: string }).updatedAt;
          if (serverUpdatedAt && serverUpdatedAt !== expectedUpdatedAt) {
            throw new Error(
              'CONFLICT: Someone else saved draft settings meanwhile. Reload before saving.',
            );
          }
        }
        tx.set(ref, {
          ...valid,
          updatedAt: nextUpdatedAt,
          updatedBy: actorUid,
        });
      });

      return nextUpdatedAt;
    },

    // Draft collections
    async listDraftDocs(datasetId: string, type: DraftContentType): Promise<DraftRecordWrapper[]> {
      const snap = await getDocsFromServer(
        collection(db(), 'datasets', datasetId, `draft_${type}`),
      );
      return snap.docs
        .map((d) => {
          const decoded = decodeFirestoreDoc(type, d.data() as Record<string, unknown>);
          return {
            docId: d.id,
            data: decoded,
            deleted: decoded.deleted === true,
            updatedAt: typeof decoded.updatedAt === 'string' ? decoded.updatedAt : undefined,
            updatedBy: typeof decoded.updatedBy === 'string' ? decoded.updatedBy : undefined,
          };
        })
        .sort((a, b) => a.docId.localeCompare(b.docId));
    },

    async saveDraftDoc(
      datasetId: string,
      type: DraftContentType,
      item: Record<string, unknown>,
      actorUid: string,
      options: { expectedUpdatedAt?: string; forceOverwrite?: boolean } = {},
    ): Promise<string> {
      const docId = getDraftItemId(type, item);
      if (!docId) {
        throw new Error(`Missing document ID for ${type}.`);
      }

      const nextUpdatedAt = new Date().toISOString();
      const payload = encodeFirestoreDoc(type, {
        ...item,
        updatedAt: nextUpdatedAt,
        updatedBy: actorUid,
      });
      delete payload.verifiedAt;
      delete payload.verifiedBy;

      const ref = doc(db(), 'datasets', datasetId, `draft_${type}`, docId);
      await runTransaction(db(), async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists() && !options.forceOverwrite && options.expectedUpdatedAt) {
          const serverUpdatedAt = (snap.data() as { updatedAt?: string }).updatedAt;
          if (serverUpdatedAt && serverUpdatedAt !== options.expectedUpdatedAt) {
            throw new Error(
              `CONFLICT: "${docId}" was modified by someone else (${serverUpdatedAt}). Reload or overwrite.`,
            );
          }
        }
        tx.set(ref, payload);
      });

      return nextUpdatedAt;
    },

    async setDraftDeleted(
      datasetId: string,
      type: DraftContentType,
      docId: string,
      deleted: boolean,
      actorUid: string,
    ): Promise<void> {
      const ref = doc(db(), 'datasets', datasetId, `draft_${type}`, docId);
      await updateDoc(ref, {
        deleted,
        updatedAt: new Date().toISOString(),
        updatedBy: actorUid,
      });
    },

    async purgeDeletedDraft(
      datasetId: string,
      type: DraftContentType,
      docId: string,
    ): Promise<void> {
      await deleteDoc(doc(db(), 'datasets', datasetId, `draft_${type}`, docId));
    },

    // Feedback
    async listFeedback(datasetId: string): Promise<StoredFeedback[]> {
      const snap = await getDocsFromServer(
        query(
          collection(db(), 'datasets', datasetId, 'feedback'),
          orderBy('createdAt', 'desc'),
          limit(500),
        ),
      );
      return snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          docId: d.id,
          type: raw.type as Feedback['type'],
          locationId: typeof raw.locationId === 'string' ? raw.locationId : undefined,
          lang: raw.lang as Feedback['lang'],
          message: String(raw.message ?? ''),
          status: (raw.status as FeedbackStatus) ?? 'new',
          createdAt: toIso(raw.createdAt),
          statusUpdatedAt: toIso(raw.statusUpdatedAt),
          statusUpdatedBy:
            typeof raw.statusUpdatedBy === 'string' ? raw.statusUpdatedBy : undefined,
        };
      });
    },

    async updateFeedbackStatus(
      datasetId: string,
      docId: string,
      status: FeedbackStatus,
      actorUid: string,
    ): Promise<void> {
      FeedbackStatusSchema.parse(status);
      await updateDoc(doc(db(), 'datasets', datasetId, 'feedback', docId), {
        status,
        statusUpdatedAt: serverTimestamp(),
        statusUpdatedBy: actorUid,
      });
    },

    async deleteFeedback(datasetId: string, docId: string): Promise<void> {
      await deleteDoc(doc(db(), 'datasets', datasetId, 'feedback', docId));
    },

    // Search Log
    async listSearchLogs(datasetId: string): Promise<StoredSearchLog[]> {
      const snap = await getDocsFromServer(
        query(
          collection(db(), 'datasets', datasetId, 'search_log'),
          orderBy('createdAt', 'desc'),
          limit(500),
        ),
      );
      return snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          docId: d.id,
          query: String(raw.query ?? ''),
          lang: raw.lang as SearchLogEntry['lang'],
          createdAt: toIso(raw.createdAt),
          count: typeof raw.count === 'number' ? raw.count : 1,
        };
      });
    },

    async deleteSearchLogEntry(datasetId: string, docId: string): Promise<void> {
      await deleteDoc(doc(db(), 'datasets', datasetId, 'search_log', docId));
    },

    // Publish log
    async listPublishLogs(datasetId: string): Promise<PublishLogRecord[]> {
      const snap = await getDocsFromServer(
        query(
          collection(db(), 'datasets', datasetId, 'publish_log'),
          orderBy('publishedAt', 'desc'),
          limit(100),
        ),
      );
      return snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          docId: d.id,
          datasetId,
          versions: (raw.versions as Record<string, number>) ?? {},
          counts: (raw.counts as Record<string, number>) ?? {},
          warningsAccepted: typeof raw.warningsAccepted === 'number' ? raw.warningsAccepted : 0,
          publishedBy: (raw.publishedBy as { uid: string; name: string }) ?? {
            uid: '',
            name: 'Unknown',
          },
          publishedAt: toIso(raw.publishedAt),
        };
      });
    },

    // Wizard state (skipped steps + last visited step; never stores %)
    async getWizardState(datasetId: string): Promise<WizardState> {
      const snap = await getDocFromServer(doc(db(), 'datasets', datasetId, 'wizard', 'state'));
      if (!snap.exists()) {
        return { skippedSteps: {} };
      }
      const raw = snap.data() as Record<string, unknown>;
      return {
        skippedSteps:
          raw.skippedSteps && typeof raw.skippedSteps === 'object'
            ? (raw.skippedSteps as WizardState['skippedSteps'])
            : {},
        lastStep:
          typeof raw.lastStep === 'string' ? (raw.lastStep as WizardState['lastStep']) : undefined,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
        updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
      };
    },

    async saveWizardState(datasetId: string, state: WizardState, actorUid: string): Promise<void> {
      await setDoc(doc(db(), 'datasets', datasetId, 'wizard', 'state'), {
        skippedSteps: state.skippedSteps ?? {},
        ...(state.lastStep ? { lastStep: state.lastStep } : {}),
        updatedAt: new Date().toISOString(),
        updatedBy: actorUid,
      });
    },
  };
}

export type FirestoreAdminService = ReturnType<typeof createFirestoreAdminService>;

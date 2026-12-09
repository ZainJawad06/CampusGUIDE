import { z } from 'zod';
import { DatasetIdSchema } from './dataset';

export const AdminRoleSchema = z.enum(['owner', 'supervisor', 'editor']);

export const AdminUserSchema = z.object({
  uid: z.string().trim().min(1),
  name: z.string().trim().min(1),
  email: z.string().email(),
  role: AdminRoleSchema,
  datasetIds: z.array(DatasetIdSchema),
  active: z.boolean(),
});

export type AdminRole = z.infer<typeof AdminRoleSchema>;
export type AdminUser = z.infer<typeof AdminUserSchema>;

// Firestore scoped admin & membership models (Session 3A)
export const DatasetMemberRoleSchema = z.enum(['editor', 'supervisor']);
export type DatasetMemberRole = z.infer<typeof DatasetMemberRoleSchema>;

export const AdminRecordSchema = z.object({
  uid: z.string().trim().min(1),
  name: z.string().trim().min(1),
  email: z.string().email(),
  active: z.boolean(),
  isPlatformOwner: z.boolean(),
  createdAt: z.unknown().optional(),
  createdBy: z.string().optional(),
});
export type AdminRecord = z.infer<typeof AdminRecordSchema>;

export const DatasetMemberSchema = z.object({
  uid: z.string().trim().min(1),
  datasetId: DatasetIdSchema,
  role: DatasetMemberRoleSchema,
  name: z.string().trim().min(1),
  email: z.string().email(),
  active: z.boolean(),
  createdAt: z.unknown().optional(),
  createdBy: z.string().optional(),
});
export type DatasetMember = z.infer<typeof DatasetMemberSchema>;

export const RESERVED_DATASET_IDS = [
  'admin',
  'c',
  'l',
  'api',
  'platform',
  'assets',
  'data',
  'static',
] as const;

export function isValidNewDatasetId(id: string): boolean {
  if (!DatasetIdSchema.safeParse(id).success) return false;
  return !(RESERVED_DATASET_IDS as readonly string[]).includes(id);
}

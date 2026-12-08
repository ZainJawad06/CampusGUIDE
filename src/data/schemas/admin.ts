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

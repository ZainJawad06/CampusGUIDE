import { z } from 'zod';
import { L10nSchema } from './l10n';

export const EmergencyContactSchema = z.object({
  id: z.string().trim().min(1),
  label: L10nSchema,
  phone: z.string().trim().min(1),
  order: z.number().int().min(0),
  icon: z.string().trim().min(1),
});

export type EmergencyContact = z.infer<typeof EmergencyContactSchema>;

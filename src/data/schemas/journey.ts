import { z } from 'zod';
import { L10nSchema } from './l10n';
import { LocationIdSchema } from './location';

export const USER_ROLES = ['student', 'parent', 'visitor', 'applicant'] as const;

export const UserRoleSchema = z.enum(USER_ROLES);

export const JourneyStepSchema = z.object({
  order: z.number().int().min(1),
  locationId: LocationIdSchema,
  note: L10nSchema.optional(),
});

export const JourneySchema = z.object({
  role: UserRoleSchema,
  title: L10nSchema,
  steps: z.array(JourneyStepSchema).min(1),
});

export type UserRole = z.infer<typeof UserRoleSchema>;
export type JourneyStep = z.infer<typeof JourneyStepSchema>;
export type Journey = z.infer<typeof JourneySchema>;

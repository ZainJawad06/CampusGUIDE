import { z } from 'zod';
import { TermMapSchema } from './l10n';
import { LocationIdSchema } from './location';

export const SituationSchema = z.object({
  id: z.string().trim().min(1),
  phrases: TermMapSchema,
  tags: z.array(z.string().min(1)),
  locationIds: z.array(LocationIdSchema).min(1),
  isEmergency: z.boolean(),
});

export type Situation = z.infer<typeof SituationSchema>;

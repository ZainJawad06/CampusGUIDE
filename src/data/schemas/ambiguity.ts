import { z } from 'zod';
import { L10nSchema, TermMapSchema } from './l10n';
import { LocationIdSchema } from './location';

export const AmbiguityOptionSchema = z.object({
  locationId: LocationIdSchema,
  difference: L10nSchema,
});

export const AmbiguityGroupSchema = z.object({
  id: z.string().trim().min(1),
  terms: TermMapSchema,
  options: z.array(AmbiguityOptionSchema).min(2, 'Ambiguity group must have at least 2 options'),
});

export type AmbiguityOption = z.infer<typeof AmbiguityOptionSchema>;
export type AmbiguityGroup = z.infer<typeof AmbiguityGroupSchema>;

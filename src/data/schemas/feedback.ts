import { z } from 'zod';
import { IsoDateTimeSchema, LanguageCodeSchema } from './l10n';
import { LocationIdSchema } from './location';

export const FeedbackTypeSchema = z.enum([
  'wrong_building',
  'wrong_route',
  'wrong_timing',
  'wrong_translation',
  'other',
]);

export const FeedbackStatusSchema = z.enum(['new', 'reviewed', 'fixed']);

export const FeedbackSchema = z.object({
  type: FeedbackTypeSchema,
  locationId: LocationIdSchema.optional(),
  lang: LanguageCodeSchema,
  message: z.string().trim().min(1).max(300),
  status: FeedbackStatusSchema,
  createdAt: IsoDateTimeSchema,
});

export const SearchLogEntrySchema = z.object({
  query: z.string().trim().min(1).max(100),
  lang: LanguageCodeSchema,
  createdAt: IsoDateTimeSchema,
  count: z.number().int().min(1),
});

export type FeedbackType = z.infer<typeof FeedbackTypeSchema>;
export type FeedbackStatus = z.infer<typeof FeedbackStatusSchema>;
export type Feedback = z.infer<typeof FeedbackSchema>;
export type SearchLogEntry = z.infer<typeof SearchLogEntrySchema>;

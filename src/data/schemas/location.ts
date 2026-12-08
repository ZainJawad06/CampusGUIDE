import { z } from 'zod';
import { isSupportedLanguage, type LanguageCode } from '../../i18n/languages';
import { IsoDateTimeSchema, L10nSchema, TermMapSchema } from './l10n';
import { TimingsSchema } from './timings';

export const LocationIdSchema = z
  .string()
  .regex(/^[A-Z0-9]+(-[A-Z0-9]+)*$/, 'Location id must be uppercase alphanumeric with hyphens');

export const LOCATION_CATEGORIES = [
  'academic',
  'admin',
  'food',
  'medical',
  'hostel',
  'gate',
  'sports',
  'transport',
  'facility',
  'other',
] as const;

export const LocationCategorySchema = z.enum(LOCATION_CATEGORIES);

export const LocationContactSchema = z.object({
  label: L10nSchema,
  phone: z.string().trim().min(1),
  email: z.string().email().optional(),
});

export const LocationDocumentSchema = z.object({
  label: L10nSchema,
  note: L10nSchema.optional(),
});

export type ReviewedBy = Partial<Record<LanguageCode, string>>;

export const ReviewedBySchema: z.ZodType<ReviewedBy> = z
  .record(z.string(), z.string().trim().min(1))
  .refine((record) => Object.keys(record).every((key) => isSupportedLanguage(key)), {
    message: 'reviewedBy keys must be supported language codes',
  }) as unknown as z.ZodType<ReviewedBy>;

export const LocationSchema = z.object({
  id: LocationIdSchema,
  category: LocationCategorySchema,
  name: L10nSchema,
  altNames: TermMapSchema.default({}),
  description: L10nSchema.optional(),
  whereText: L10nSchema,
  tags: z.array(z.string().min(1)),
  timings: TimingsSchema,
  open24x7: z.boolean(),
  contacts: z.array(LocationContactSchema),
  documents: z.array(LocationDocumentSchema),
  nearbyIds: z.array(LocationIdSchema),
  reviewedBy: ReviewedBySchema,
  verifiedAt: IsoDateTimeSchema.optional(),
  verifiedBy: z.string().trim().min(1).optional(),
  updatedAt: IsoDateTimeSchema,
  deleted: z.boolean().default(false),
});

export type LocationCategory = z.infer<typeof LocationCategorySchema>;
export type LocationContact = z.infer<typeof LocationContactSchema>;
export type LocationDocument = z.infer<typeof LocationDocumentSchema>;
export type Location = z.infer<typeof LocationSchema>;

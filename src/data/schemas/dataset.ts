import { z } from 'zod';
import { L10nSchema, LanguageCodeSchema } from './l10n';

export const DatasetIdSchema = z
  .string()
  .regex(
    /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/,
    'Dataset id must be 3-30 characters of lowercase letters, digits, and hyphens',
  );

export const DatasetStatusSchema = z.enum(['draft', 'active']);

export const DatasetIndexEntrySchema = z.object({
  id: DatasetIdSchema,
  status: DatasetStatusSchema,
  isDemo: z.boolean(),
});

export const DatasetSupervisorSchema = z.object({
  name: z.string().trim().min(1),
  role: z.string().trim().min(1),
  email: z.string().email(),
  phone: z.string().trim().min(1),
});

export const DatasetConfigSchema = z
  .object({
    id: DatasetIdSchema,
    name: L10nSchema,
    isDemo: z.boolean(),
    status: DatasetStatusSchema,
    languages: z
      .array(LanguageCodeSchema)
      .min(1)
      .refine((langs) => langs.includes('en'), {
        message: 'Dataset languages must include "en"',
      })
      .refine((langs) => new Set(langs).size === langs.length, {
        message: 'Dataset languages must be unique',
      }),
    defaultLanguage: LanguageCodeSchema,
    timezone: z.string().min(1).default('Asia/Kolkata'),
    supervisor: DatasetSupervisorSchema,
    qrBaseUrl: z
      .string()
      .url()
      .refine((url) => /^https?:\/\//i.test(url), {
        message: 'qrBaseUrl must use http:// or https://',
      }),
  })
  .refine((cfg) => cfg.languages.includes(cfg.defaultLanguage), {
    message: 'defaultLanguage must be included in dataset languages',
    path: ['defaultLanguage'],
  });

export type DatasetStatus = z.infer<typeof DatasetStatusSchema>;
export type DatasetIndexEntry = z.infer<typeof DatasetIndexEntrySchema>;
export type DatasetConfig = z.infer<typeof DatasetConfigSchema>;

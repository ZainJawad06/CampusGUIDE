import { z } from 'zod';
import { AmbiguityGroupSchema } from './ambiguity';
import { DatasetConfigSchema } from './dataset';
import { EmergencyContactSchema } from './emergency';
import { JourneySchema } from './journey';
import { IsoDateTimeSchema } from './l10n';
import { LocationSchema } from './location';
import { NoticeSchema } from './notice';
import { OverrideSchema } from './override';
import { SituationSchema } from './situation';

export const DatasetSourceSchema = z.enum(['live', 'cache', 'bundled']);

export const DatasetMetaSchema = z.object({
  source: DatasetSourceSchema,
  version: z.string().min(1),
  updatedAt: IsoDateTimeSchema,
  publishedAt: IsoDateTimeSchema.optional(),
  bundleVersions: z.record(z.string(), z.number().int().min(0)).optional(),
});

export const DatasetDataSchema = z.object({
  config: DatasetConfigSchema,
  locations: z.array(LocationSchema),
  journeys: z.array(JourneySchema),
  situations: z.array(SituationSchema),
  ambiguity: z.array(AmbiguityGroupSchema),
  notices: z.array(NoticeSchema),
  emergency: z.array(EmergencyContactSchema),
  overrides: z.array(OverrideSchema),
  meta: DatasetMetaSchema,
});

export type DatasetSource = z.infer<typeof DatasetSourceSchema>;
export type DatasetMeta = z.infer<typeof DatasetMetaSchema>;
export type DatasetData = z.infer<typeof DatasetDataSchema>;

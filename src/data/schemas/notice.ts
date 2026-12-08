import { z } from 'zod';
import { IsoDateTimeSchema, L10nSchema } from './l10n';
import { LocationIdSchema } from './location';

export const NoticeSeveritySchema = z.enum(['info', 'warning']);

export const NoticeSchema = z.object({
  id: z.string().trim().min(1),
  text: L10nSchema,
  startAt: IsoDateTimeSchema,
  endAt: IsoDateTimeSchema,
  severity: NoticeSeveritySchema,
  locationId: LocationIdSchema.optional(),
});

export type NoticeSeverity = z.infer<typeof NoticeSeveritySchema>;
export type Notice = z.infer<typeof NoticeSchema>;

import { z } from 'zod';
import { L10nSchema } from './l10n';
import { LocationIdSchema } from './location';
import { TimePairSchema } from './timings';

export const DateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine(
    (dateStr) => {
      const [year, month, day] = dateStr.split('-').map(Number);
      if (!year || !month || !day) return false;
      const d = new Date(Date.UTC(year, month - 1, day));
      return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
    },
    { message: 'Invalid calendar date' },
  );

export const OverrideSchema = z.object({
  id: z.string().trim().min(1),
  date: DateStringSchema,
  scope: z.union([z.literal('all'), LocationIdSchema]),
  type: z.enum(['closed', 'special']),
  hours: z.array(TimePairSchema).optional(),
  reason: L10nSchema,
});

export type Override = z.infer<typeof OverrideSchema>;

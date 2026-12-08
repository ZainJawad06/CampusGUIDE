import { z } from 'zod';

const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const TimePairSchema = z
  .tuple([
    z.string().regex(HHMM_REGEX, 'Open time must be in HH:MM format'),
    z.string().regex(HHMM_REGEX, 'Close time must be in HH:MM format'),
  ])
  .refine(([open, close]) => open !== close, {
    message: 'Open and close times must differ',
  });

export type TimePair = z.infer<typeof TimePairSchema>;

export const TimingsSchema = z.object({
  weekly: z.object({
    mon: z.array(TimePairSchema),
    tue: z.array(TimePairSchema),
    wed: z.array(TimePairSchema),
    thu: z.array(TimePairSchema),
    fri: z.array(TimePairSchema),
    sat: z.array(TimePairSchema),
    sun: z.array(TimePairSchema),
  }),
});

export type Timings = z.infer<typeof TimingsSchema>;

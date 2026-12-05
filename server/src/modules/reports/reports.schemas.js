import { z } from 'zod';

export const reportsQuerySchema = z.object({
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional(),
  months: z.coerce.number().int().min(3).max(24).default(6),
});

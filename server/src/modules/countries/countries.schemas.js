import { z } from 'zod';

const countryCode = z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/);

export const listCountriesQuerySchema = z.object({
  active: z.enum(['true', 'false']).optional(),
  hasPolicies: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(80).optional(),
  region: z.string().trim().max(80).optional(),
});

export const countryCodeParamSchema = z.object({ code: countryCode });

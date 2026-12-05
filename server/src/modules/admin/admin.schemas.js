import { z } from 'zod';

export const createCountrySchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'Use a 2-letter country code'),
  name: z.string().trim().min(2).max(120),
  region: z.string().trim().max(80).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateCountrySchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    region: z.string().trim().max(80).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const listUsersQuerySchema = z.object({
  role: z.enum(['applicant', 'agent', 'admin']).optional(),
  search: z.string().trim().max(100).optional(),
});

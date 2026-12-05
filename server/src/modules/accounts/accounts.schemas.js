import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address');

const password = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

const phone = z
  .string()
  .trim()
  .max(30)
  .regex(/^[+()\d\s-]*$/, 'Enter a valid phone number');

const permissions = z.record(z.boolean());

export const accountIdParamSchema = z.object({
  id: z.string().uuid('Invalid account identifier'),
});

export const listAccountsQuerySchema = z.object({
  role: z.enum(['applicant', 'agent', 'admin']).optional(),
  status: z.enum(['active', 'inactive', 'all']).default('all'),
  search: z.string().trim().max(100).optional(),
});

export const createAccountSchema = z.object({
  email,
  password,
  fullName: z.string().trim().min(2).max(120),
  phone: phone.optional().or(z.literal('')),
  role: z.enum(['agent', 'admin']).default('agent'),
  permissions: permissions.default({}),
});

export const updateAccountSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    phone: phone.nullable().optional(),
    role: z.enum(['applicant', 'agent', 'admin']).optional(),
    isActive: z.boolean().optional(),
    permissions: permissions.optional(),
    password: password.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

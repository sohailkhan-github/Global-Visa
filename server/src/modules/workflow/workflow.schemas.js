import { z } from 'zod';

const status = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9_]{1,40}$/, 'Use a lowercase status key');

export const workflowStatusParamSchema = z.object({ status });

export const workflowTransitionParamSchema = z.object({
  fromStatus: status,
  toStatus: status,
});

export const updateStageSchema = z
  .object({
    label: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(400).nullable().optional(),
    sortOrder: z.coerce.number().int().min(0).max(999).optional(),
    isTerminal: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const createTransitionSchema = z.object({
  fromStatus: status,
  toStatus: status,
  staffAllowed: z.boolean().default(true),
});

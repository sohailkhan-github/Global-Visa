import { z } from 'zod';
import { eligibilityRulesSchema, requirementsSchema } from '../../services/policyEngine.js';

const countryCode = z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/);
const currency = z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/);

export const listPoliciesQuerySchema = z.object({
  destination: countryCode.optional(),
  nationality: countryCode.optional(),
  type: z.string().trim().max(60).optional(),
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const policyIdParamSchema = z.object({
  id: z.string().uuid('Invalid policy identifier'),
});

export const policyDetailQuerySchema = z.object({
  nationality: countryCode.optional(),
});

/* --------------------------------------------------------------------------
 * Admin policy authoring
 * ------------------------------------------------------------------------ */
const policyFields = {
  countryCode,
  visaType: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,59}$/, 'Use a lowercase slug, e.g. tourist'),
  name: z.string().trim().min(2).max(160),
  summary: z.string().trim().max(600).nullable().optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  processingTimeMinDays: z.coerce.number().int().min(0).max(730),
  processingTimeMaxDays: z.coerce.number().int().min(0).max(730),
  baseFeeCents: z.coerce.number().int().min(0).max(10_000_000),
  serviceFeeCents: z.coerce.number().int().min(0).max(10_000_000),
  currency,
  validityDays: z.coerce.number().int().positive().max(3650).nullable().optional(),
  maxStayDays: z.coerce.number().int().positive().max(3650).nullable().optional(),
  entryType: z.enum(['single', 'multiple']),
  requirements: requirementsSchema,
  eligibility: eligibilityRulesSchema,
  isActive: z.boolean(),
};

/**
 * Create applies defaults; update must NOT, otherwise a PATCH that omits a
 * field would silently reset it (e.g. wiping eligibility exclusions).
 */
const createPolicyFields = {
  ...policyFields,
  serviceFeeCents: policyFields.serviceFeeCents.default(0),
  entryType: policyFields.entryType.default('single'),
  eligibility: policyFields.eligibility.default({ default: 'eligible', excluded: [], eta: [] }),
  isActive: policyFields.isActive.default(true),
};

export const createPolicySchema = z
  .object(createPolicyFields)
  .superRefine((policy, ctx) => {
    if (policy.processingTimeMaxDays < policy.processingTimeMinDays) {
      ctx.addIssue({
        code: 'custom',
        message: 'Maximum processing time must be at least the minimum',
        path: ['processingTimeMaxDays'],
      });
    }
  });

export const updatePolicySchema = z.object(policyFields).partial();

export const adminListPoliciesQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  country: countryCode.optional(),
  active: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

import { z } from 'zod';

export const APPLICATION_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'additional_info_required',
  'approved',
  'rejected',
  'cancelled',
];

const status = z.enum(APPLICATION_STATUSES);
const countryCode = z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/);

export const applicationIdParamSchema = z.object({
  id: z.string().uuid('Invalid application identifier'),
});

export const documentParamSchema = z.object({
  id: z.string().uuid('Invalid application identifier'),
  documentId: z.string().uuid('Invalid document identifier'),
});

export const documentIdParamSchema = z.object({
  id: z.string().uuid('Invalid document identifier'),
});

export const createApplicationSchema = z.object({
  policyId: z.string().uuid('Invalid visa policy'),
});

export const listMyApplicationsQuerySchema = z.object({
  status: status.optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const updateApplicationSchema = z.object({
  submittedData: z.record(z.string(), z.unknown()),
});

export const uploadDocumentSchema = z.object({
  slotKey: z.string().regex(/^[a-z][a-zA-Z0-9_]{0,63}$/, 'Invalid document slot'),
});

export const adminListApplicationsQuerySchema = z.object({
  status: status.optional(),
  country: countryCode.optional(),
  q: z.string().trim().max(100).optional(),
  assignedTo: z
    .union([z.literal('me'), z.literal('unassigned'), z.string().uuid()])
    .optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const updateStatusSchema = z.object({
  status: z.enum(['under_review', 'approved', 'rejected', 'additional_info_required']),
  note: z.string().trim().max(2000).optional(),
});

export const assignAgentSchema = z.object({
  agentId: z.string().uuid().nullable(),
});

export const documentVerifySchema = z.object({
  status: z.enum(['verified', 'rejected']),
  reason: z.string().trim().max(500).optional(),
});

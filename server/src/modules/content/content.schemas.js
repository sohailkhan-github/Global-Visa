import { z } from 'zod';

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{0,80}$/, 'Use a lowercase slug, e.g. about-us');

const locale = z
  .string()
  .trim()
  .regex(/^[a-z]{2}(-[A-Za-z]{2})?$/, 'Use a locale such as en, fr or pt-BR');

const countryCode = z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/);

export const CONTENT_TYPES = ['page', 'banner', 'faq', 'notice'];
export const CONTENT_STATUSES = [
  'draft',
  'in_review',
  'approved',
  'scheduled',
  'published',
  'archived',
];

export const contentIdParamSchema = z.object({
  id: z.string().uuid('Invalid content identifier'),
});

export const contentVersionParamSchema = z.object({
  id: z.string().uuid('Invalid content identifier'),
  versionId: z.string().uuid('Invalid version identifier'),
});

const contentFields = {
  slug,
  title: z.string().trim().min(2).max(200),
  contentType: z.enum(CONTENT_TYPES).default('page'),
  locale: locale.default('en'),
  countryCode: countryCode.nullable().optional(),
  summary: z.string().trim().max(600).nullable().optional(),
  body: z.string().max(100_000).default(''),
  seoTitle: z.string().trim().max(200).nullable().optional(),
  seoDescription: z.string().trim().max(400).nullable().optional(),
};

export const createContentSchema = z.object(contentFields);

export const updateContentSchema = z
  .object(contentFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const listContentQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(CONTENT_STATUSES).optional(),
  locale: locale.optional(),
  country: countryCode.optional(),
  contentType: z.enum(CONTENT_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const publicContentQuerySchema = z.object({
  locale: locale.default('en'),
  country: countryCode.optional(),
  type: z.enum(CONTENT_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const publicContentSlugQuerySchema = z.object({
  locale: locale.default('en'),
  country: countryCode.optional(),
});

/** Lifecycle actions exposed by the admin UI. */
export const contentActionSchema = z.object({
  action: z.enum([
    'submit',
    'approve',
    'request_changes',
    'publish',
    'schedule',
    'unschedule',
    'unpublish',
    'archive',
    'restore',
  ]),
  scheduledFor: z.string().datetime({ offset: true }).optional(),
  note: z.string().trim().max(500).optional(),
});

export const rollbackContentSchema = z.object({
  versionId: z.string().uuid('Invalid version identifier'),
  note: z.string().trim().max(500).optional(),
});

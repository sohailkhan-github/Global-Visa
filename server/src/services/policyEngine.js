import { z } from 'zod';
import { AppError } from '../utils/errors.js';
import { zodError } from '../utils/zod.js';

/* ===========================================================================
 * Policy JSON contract
 * ---------------------------------------------------------------------------
 * The admin dashboard writes this JSON; the API validates it on save and the
 * React form renderer consumes it. Keeping one schema here means malformed
 * policies can never reach applicants.
 * ========================================================================= */

const KEY_REGEX = /^[a-z][a-zA-Z0-9_]{0,63}$/;
const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export const FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'tel',
  'number',
  'date',
  'select',
  'radio',
  'checkbox',
  'country',
];

const optionSchema = z.object({
  value: z.string().min(1).max(80),
  label: z.string().min(1).max(120),
});

export const fieldSchema = z
  .object({
    key: z.string().regex(KEY_REGEX, 'Field key must be camelCase / snake_case'),
    label: z.string().min(1).max(160),
    type: z.enum(FIELD_TYPES),
    required: z.boolean().default(false),
    placeholder: z.string().max(200).optional(),
    help: z.string().max(600).optional(),
    minLength: z.number().int().min(0).max(5000).optional(),
    maxLength: z.number().int().min(1).max(5000).optional(),
    min: z.number().optional(),
    max: z.number().optional(),
    minAge: z.number().int().min(0).max(120).optional(),
    maxAge: z.number().int().min(0).max(120).optional(),
    minDate: z.union([z.literal('today'), z.string().regex(DATE_REGEX)]).optional(),
    maxDate: z.union([z.literal('today'), z.string().regex(DATE_REGEX)]).optional(),
    pattern: z.string().min(1).max(300).optional(),
    patternMessage: z.string().max(200).optional(),
    options: z.array(optionSchema).min(1).max(60).optional(),
    prefill: z.enum(['fullName', 'email', 'phone', 'nationality']).optional(),
    rows: z.number().int().min(2).max(12).optional(),
    showIf: z
      .object({
        field: z.string().regex(KEY_REGEX),
        equals: z.union([z.string(), z.number(), z.boolean()]),
      })
      .optional(),
  })
  .superRefine((field, ctx) => {
    if (['select', 'radio'].includes(field.type) && !field.options?.length) {
      ctx.addIssue({
        code: 'custom',
        message: `${field.type} fields must define at least one option`,
        path: ['options'],
      });
    }
    if (field.pattern) {
      try {
        new RegExp(field.pattern);
      } catch {
        ctx.addIssue({
          code: 'custom',
          message: 'pattern is not a valid regular expression',
          path: ['pattern'],
        });
      }
    }
    if (field.min != null && field.max != null && field.min > field.max) {
      ctx.addIssue({ code: 'custom', message: 'min cannot exceed max', path: ['min'] });
    }
    if (
      field.minLength != null &&
      field.maxLength != null &&
      field.minLength > field.maxLength
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'minLength cannot exceed maxLength',
        path: ['minLength'],
      });
    }
  });

export const sectionSchema = z.object({
  key: z.string().regex(KEY_REGEX),
  title: z.string().min(1).max(160),
  description: z.string().max(600).optional(),
  fields: z.array(fieldSchema).min(1).max(40),
});

export const documentSlotSchema = z.object({
  key: z.string().regex(KEY_REGEX),
  label: z.string().min(1).max(160),
  description: z.string().max(600).optional(),
  required: z.boolean().default(true),
  accept: z
    .array(z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']))
    .min(1)
    .default(['application/pdf', 'image/jpeg', 'image/png']),
  maxSizeMB: z.number().int().min(1).max(50).default(10),
});

export const requirementsSchema = z
  .object({
    schemaVersion: z.literal(1).default(1),
    sections: z.array(sectionSchema).min(1).max(12),
    documents: z.array(documentSlotSchema).max(30).default([]),
    notes: z.array(z.string().max(600)).max(12).default([]),
  })
  .superRefine((requirements, ctx) => {
    const fieldKeys = new Set();
    for (const [sectionIndex, section] of requirements.sections.entries()) {
      const sectionKeys = new Set();
      for (const [fieldIndex, field] of section.fields.entries()) {
        if (fieldKeys.has(field.key)) {
          ctx.addIssue({
            code: 'custom',
            message: `Duplicate field key "${field.key}"`,
            path: ['sections', sectionIndex, 'fields', fieldIndex, 'key'],
          });
        }
        if (sectionKeys.has(field.key)) {
          ctx.addIssue({
            code: 'custom',
            message: `Duplicate field key "${field.key}" in section`,
            path: ['sections', sectionIndex, 'fields', fieldIndex, 'key'],
          });
        }
        fieldKeys.add(field.key);
        sectionKeys.add(field.key);
        if (field.showIf && !fieldKeys.has(field.showIf.field)) {
          // The referenced field may appear later; validated in a second pass.
        }
      }
    }

    // Second pass: showIf references must point at a real field.
    for (const [sectionIndex, section] of requirements.sections.entries()) {
      for (const [fieldIndex, field] of section.fields.entries()) {
        if (field.showIf && !fieldKeys.has(field.showIf.field)) {
          ctx.addIssue({
            code: 'custom',
            message: `showIf references unknown field "${field.showIf.field}"`,
            path: ['sections', sectionIndex, 'fields', fieldIndex, 'showIf', 'field'],
          });
        }
        if (field.showIf?.field === field.key) {
          ctx.addIssue({
            code: 'custom',
            message: 'A field cannot depend on itself',
            path: ['sections', sectionIndex, 'fields', fieldIndex, 'showIf'],
          });
        }
      }
    }

    const docKeys = new Set();
    for (const [index, doc] of requirements.documents.entries()) {
      if (docKeys.has(doc.key)) {
        ctx.addIssue({
          code: 'custom',
          message: `Duplicate document key "${doc.key}"`,
          path: ['documents', index, 'key'],
        });
      }
      docKeys.add(doc.key);
    }
  });

export const eligibilityRulesSchema = z.object({
  default: z.enum(['eligible', 'eta', 'not_eligible']).default('eligible'),
  excluded: z.array(z.string().regex(COUNTRY_CODE_REGEX)).max(300).default([]),
  eta: z.array(z.string().regex(COUNTRY_CODE_REGEX)).max(300).default([]),
  notes: z.string().max(1000).optional(),
});

export const eligibilitySchema = eligibilityRulesSchema.default({
  default: 'eligible',
  excluded: [],
  eta: [],
});

/* ===========================================================================
 * Policy JSON -> Zod submission schema
 * ========================================================================= */

/** Flatten all fields across sections (field keys are globally unique). */
export function flattenFields(requirements) {
  return requirements.sections.flatMap((section) => section.fields);
}

export function isFieldVisible(field, data) {
  if (!field.showIf) return true;
  const other = data?.[field.showIf.field];
  if (other === undefined || other === null || other === '') return false;
  return String(other) === String(field.showIf.equals);
}

function isEmptyValue(value) {
  return value === undefined || value === null || value === '';
}

function isValidDateString(value) {
  if (!DATE_REGEX.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function ageOn(dateString, today = new Date()) {
  const birth = new Date(`${dateString}T00:00:00.000Z`);
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }
  return age;
}

/** Base type validation for one field (required is enforced separately). */
function buildFieldValidator(field, countryCodes) {
  switch (field.type) {
    case 'checkbox':
      return z.boolean().optional();
    case 'number':
      return z.preprocess(
        (value) => {
          if (value === '' || value === null || value === undefined) return undefined;
          if (typeof value === 'string' && value.trim() !== '') return Number(value);
          return value;
        },
        z
          .number({ message: `${field.label} must be a number` })
          .finite()
          .optional()
          .refine((value) => value === undefined || field.min == null || value >= field.min, {
            message: `${field.label} must be at least ${field.min}`,
          })
          .refine((value) => value === undefined || field.max == null || value <= field.max, {
            message: `${field.label} must be at most ${field.max}`,
          }),
      );
    case 'date':
      return z
        .string()
        .refine((value) => value === '' || isValidDateString(value), {
          message: `${field.label} must be a valid date (YYYY-MM-DD)`,
        })
        .optional();
    case 'select':
    case 'radio': {
      const allowed = new Set((field.options ?? []).map((option) => option.value));
      return z
        .string()
        .refine((value) => value === '' || allowed.has(value), {
          message: `${field.label} has an invalid selection`,
        })
        .optional();
    }
    case 'country':
      return z
        .string()
        .refine((value) => value === '' || COUNTRY_CODE_REGEX.test(value), {
          message: `${field.label} must be a 2-letter country code`,
        })
        .refine(
          (value) =>
            value === '' || countryCodes.length === 0 || countryCodes.includes(value),
          { message: `${field.label} is not a recognised country` },
        )
        .optional();
    case 'email':
      return z
        .string()
        .refine((value) => value === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
          message: `${field.label} must be a valid email address`,
        })
        .optional();
    default: {
      // text, textarea, tel
      let schema = z.string().optional();
      if (field.minLength != null) {
        schema = schema.refine(
          (value) => value === undefined || value === '' || value.length >= field.minLength,
          { message: `${field.label} must be at least ${field.minLength} characters` },
        );
      }
      if (field.maxLength != null) {
        schema = schema.refine(
          (value) => value === undefined || value.length <= field.maxLength,
          { message: `${field.label} must be at most ${field.maxLength} characters` },
        );
      }
      if (field.pattern) {
        const regex = new RegExp(field.pattern);
        schema = schema.refine(
          (value) => value === undefined || value === '' || regex.test(value),
          { message: field.patternMessage ?? `${field.label} has an invalid format` },
        );
      }
      return schema;
    }
  }
}

/**
 * Build a Zod object schema from a policy's requirements JSON.
 * Required checks are visibility-aware, so conditional fields only become
 * mandatory when they are actually shown to the applicant.
 */
export function buildSubmissionSchema(
  requirements,
  { countryCodes = [], enforceRequired = true } = {},
) {
  const fields = flattenFields(requirements);
  const shape = {};
  for (const field of fields) shape[field.key] = buildFieldValidator(field, countryCodes);

  return z
    .object(shape)
    .strict()
    .superRefine((data, ctx) => {
      for (const field of fields) {
        if (!isFieldVisible(field, data)) continue;

        const value = data[field.key];
        if (field.required && enforceRequired) {
          if (field.type === 'checkbox') {
            if (value !== true) {
              ctx.addIssue({
                code: 'custom',
                message: field.patternMessage ?? `Please confirm: ${field.label}`,
                path: [field.key],
              });
            }
          } else if (isEmptyValue(value)) {
            ctx.addIssue({
              code: 'custom',
              message: `${field.label} is required`,
              path: [field.key],
            });
          }
        }

        if (field.type === 'date' && typeof value === 'string' && value) {
          const date = new Date(`${value}T00:00:00.000Z`);
          const today = new Date();
          if (field.minAge != null && ageOn(value, today) < field.minAge) {
            ctx.addIssue({
              code: 'custom',
              message: `${field.label} requires a minimum age of ${field.minAge}`,
              path: [field.key],
            });
          }
          if (field.maxAge != null && ageOn(value, today) > field.maxAge) {
            ctx.addIssue({
              code: 'custom',
              message: `${field.label} allows a maximum age of ${field.maxAge}`,
              path: [field.key],
            });
          }
          const minDate =
            field.minDate === 'today' ? today.toISOString().slice(0, 10) : field.minDate;
          const maxDate =
            field.maxDate === 'today' ? today.toISOString().slice(0, 10) : field.maxDate;
          if (minDate && date < new Date(`${minDate}T00:00:00.000Z`)) {
            ctx.addIssue({
              code: 'custom',
              message: `${field.label} cannot be earlier than ${minDate}`,
              path: [field.key],
            });
          }
          if (maxDate && date > new Date(`${maxDate}T00:00:00.000Z`)) {
            ctx.addIssue({
              code: 'custom',
              message: `${field.label} cannot be later than ${maxDate}`,
              path: [field.key],
            });
          }
        }
      }
    });
}

/**
 * Validate submitted application data against a policy.
 * Hidden conditional fields are dropped before validation.
 *
 * `enforceRequired: false` lets applicants save an incomplete draft; field
 * types, ranges and formats are still checked. Submission always enforces
 * required fields.
 *
 * @returns {object} cleaned data
 */
export function validateSubmissionData(
  policy,
  rawData,
  { countryCodes = [], enforceRequired = true } = {},
) {
  const parsedRequirements = requirementsSchema.safeParse(policy.requirementsJson);
  if (!parsedRequirements.success) {
    throw new AppError(500, 'This visa policy is misconfigured. Please contact support.', {
      code: 'POLICY_MISCONFIGURED',
    });
  }

  const requirements = parsedRequirements.data;
  const fields = flattenFields(requirements);
  const knownKeys = new Set(fields.map((field) => field.key));
  const visibleKeys = new Set(
    fields.filter((field) => isFieldVisible(field, rawData)).map((field) => field.key),
  );

  const cleaned = {};
  for (const [key, value] of Object.entries(rawData ?? {})) {
    if (knownKeys.has(key) && visibleKeys.has(key)) cleaned[key] = value;
  }

  const result = buildSubmissionSchema(requirements, {
    countryCodes,
    enforceRequired,
  }).safeParse(cleaned);
  if (!result.success) {
    throw zodError(result.error, 'Please correct the highlighted fields.');
  }
  return result.data;
}

/* ===========================================================================
 * Eligibility
 * ========================================================================= */

/**
 * @param {object} rules eligibility_rules JSONB
 * @param {string|null} nationalityCode ISO-3166 alpha-2
 */
export function computeEligibility(rules, nationalityCode) {
  const parsed = eligibilitySchema.safeParse(rules ?? {});
  const safe = parsed.success ? parsed.data : { default: 'eligible', excluded: [], eta: [] };

  if (!nationalityCode) {
    return {
      status: safe.default,
      reason: 'Add your citizenship to your profile for a personalised eligibility check.',
      notes: safe.notes,
    };
  }

  const code = nationalityCode.toUpperCase();
  if (safe.excluded.includes(code)) {
    return {
      status: 'not_eligible',
      reason: 'Applicants with this citizenship are not currently eligible for this visa route.',
      notes: safe.notes,
    };
  }
  if (safe.eta.includes(code)) {
    return {
      status: 'eta',
      reason: 'You may qualify for a simplified electronic travel authorisation.',
      notes: safe.notes,
    };
  }
  return { status: safe.default, reason: undefined, notes: safe.notes };
}

export const ELIGIBILITY_LABELS = {
  eligible: 'Eligible to apply',
  eta: 'Electronic authorisation available',
  not_eligible: 'Not eligible',
};

/** Document slots for a policy (empty array on malformed JSON). */
export function getDocumentSlots(requirements) {
  const parsed = requirementsSchema.safeParse(requirements);
  return parsed.success ? parsed.data.documents : [];
}

export function findDocumentSlot(requirements, slotKey) {
  return getDocumentSlots(requirements).find((slot) => slot.key === slotKey) ?? null;
}

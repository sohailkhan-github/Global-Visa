import { query } from '../../config/db.js';
import {
  computeEligibility,
  eligibilitySchema,
  requirementsSchema,
} from '../../services/policyEngine.js';
import { BadRequestError, NotFoundError } from '../../utils/errors.js';
import { removeFileQuietly } from '../../utils/files.js';
import { getCountryByCode } from '../countries/countries.service.js';
import { createPolicySchema } from './policies.schemas.js';

const POLICY_SELECT = `
  p.id,
  p.visa_type                 AS "visaType",
  p.name,
  p.summary,
  p.description,
  p.processing_time_min_days  AS "processingMinDays",
  p.processing_time_max_days  AS "processingMaxDays",
  p.base_fee_cents            AS "baseFeeCents",
  p.service_fee_cents         AS "serviceFeeCents",
  p.currency,
  p.validity_days             AS "validityDays",
  p.max_stay_days             AS "maxStayDays",
  p.entry_type                AS "entryType",
  p.requirements_json         AS "requirements",
  p.eligibility_rules         AS "eligibilityRules",
  p.is_active                 AS "isActive",
  p.version,
  p.updated_at                AS "updatedAt",
  p.flyer_storage_path        AS "flyerStoragePath",
  p.flyer_original_name       AS "flyerOriginalName",
  p.flyer_mime_type           AS "flyerMimeType",
  p.flyer_size_bytes          AS "flyerSizeBytes",
  p.flyer_uploaded_at         AS "flyerUploadedAt",
  c.code                      AS "countryCode",
  c.name                      AS "countryName",
  c.region                    AS "countryRegion"
`;

function mapPolicy(row, nationality, { includeRequirements = false, includeEligibilityRules = false } = {}) {
  const parsed = requirementsSchema.safeParse(row.requirements ?? {});
  const requirements = parsed.success ? parsed.data : null;

  return {
    id: row.id,
    country: {
      code: row.countryCode,
      name: row.countryName,
      region: row.countryRegion,
    },
    visaType: row.visaType,
    name: row.name,
    summary: row.summary,
    description: row.description,
    processingTimeDays: { min: row.processingMinDays, max: row.processingMaxDays },
    fees: {
      baseCents: row.baseFeeCents,
      serviceCents: row.serviceFeeCents,
      totalCents: row.baseFeeCents + row.serviceFeeCents,
      currency: row.currency,
    },
    validityDays: row.validityDays,
    maxStayDays: row.maxStayDays,
    entryType: row.entryType,
    documentCount: requirements?.documents.length ?? 0,
    eligibility: computeEligibility(row.eligibilityRules, nationality),
    ...(includeRequirements ? { requirements, notes: requirements?.notes ?? [] } : {}),
    ...(includeEligibilityRules ? { eligibilityRules: row.eligibilityRules } : {}),
    flyer: row.flyerStoragePath
      ? {
          url: `/api/policies/${row.id}/flyer`,
          originalName: row.flyerOriginalName,
          mimeType: row.flyerMimeType,
          sizeBytes: row.flyerSizeBytes != null ? Number(row.flyerSizeBytes) : null,
          uploadedAt: row.flyerUploadedAt,
        }
      : null,
    isActive: row.isActive,
    version: row.version,
    updatedAt: row.updatedAt,
  };
}

export async function listPolicies({ destination, nationality, type, search, limit }) {
  const { rows } = await query(
    `SELECT ${POLICY_SELECT}
       FROM visa_policies p
       JOIN countries c ON c.id = p.country_id
      WHERE p.is_active = true
        AND c.is_active = true
        AND ($1::char(2) IS NULL OR c.code = $1)
        AND ($2::text IS NULL OR p.visa_type = $2)
        AND ($3::text IS NULL OR p.name ILIKE $3 OR p.summary ILIKE $3
             OR c.name ILIKE $3 OR p.visa_type ILIKE $3)
      ORDER BY c.name ASC, p.name ASC
      LIMIT $4`,
    [destination ?? null, type ?? null, search ? `%${search}%` : null, limit],
  );

  return rows.map((row) => mapPolicy(row, nationality));
}

export async function getPolicyById(id, { nationality, includeInactive = false } = {}) {
  const { rows } = await query(
    `SELECT ${POLICY_SELECT}
       FROM visa_policies p
       JOIN countries c ON c.id = p.country_id
      WHERE p.id = $1
        AND ($2::boolean OR (p.is_active = true AND c.is_active = true))`,
    [id, includeInactive],
  );

  if (!rows[0]) throw new NotFoundError('Visa policy not found.');
  return mapPolicy(rows[0], nationality, {
    includeRequirements: true,
    includeEligibilityRules: includeInactive,
  });
}

export async function listVisaTypes() {
  const { rows } = await query(
    `SELECT p.visa_type AS "visaType", COUNT(*)::int AS "policyCount"
       FROM visa_policies p
       JOIN countries c ON c.id = p.country_id
      WHERE p.is_active = true AND c.is_active = true
      GROUP BY p.visa_type
      ORDER BY p.visa_type ASC`,
  );
  return rows;
}

/* --------------------------------------------------------------------------
 * Admin authoring
 * ------------------------------------------------------------------------ */

export async function adminListPolicies({ search, country, active, limit }) {
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(p.name ILIKE $${params.length} OR c.name ILIKE $${params.length} OR p.visa_type ILIKE $${params.length})`,
    );
  }
  if (country) {
    params.push(country);
    conditions.push(`c.code = $${params.length}`);
  }
  if (active !== undefined) {
    params.push(active);
    conditions.push(`p.is_active = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  params.push(limit);

  const { rows } = await query(
    `SELECT ${POLICY_SELECT}
       FROM visa_policies p
       JOIN countries c ON c.id = p.country_id
       ${where}
      ORDER BY c.name ASC, p.name ASC
      LIMIT $${params.length}`,
    params,
  );

  return rows.map((row) => mapPolicy(row, null, { includeRequirements: true }));
}

async function getAdminPolicyRow(id) {
  const { rows } = await query(
    `SELECT ${POLICY_SELECT}
       FROM visa_policies p
       JOIN countries c ON c.id = p.country_id
      WHERE p.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

export async function adminGetPolicy(id) {
  const row = await getAdminPolicyRow(id);
  if (!row) throw new NotFoundError('Visa policy not found.');
  return mapPolicy(row, null, {
    includeRequirements: true,
    includeEligibilityRules: true,
  });
}

export async function createPolicy(input, adminUserId) {
  const country = await getCountryByCode(input.countryCode);
  if (!country) throw new BadRequestError('Destination country was not found.');

  const requirements = requirementsSchema.parse(input.requirements);
  const eligibility = eligibilitySchema.parse(input.eligibility ?? {});

  const { rows } = await query(
    `INSERT INTO visa_policies (
       country_id, visa_type, name, summary, description,
       processing_time_min_days, processing_time_max_days,
       base_fee_cents, service_fee_cents, currency,
       validity_days, max_stay_days, entry_type,
       requirements_json, eligibility_rules, is_active, created_by
     ) VALUES (
       $1, $2, $3, $4, $5,
       $6, $7,
       $8, $9, $10,
       $11, $12, $13,
       $14::jsonb, $15::jsonb, $16, $17
     ) RETURNING id`,
    [
      country.id,
      input.visaType,
      input.name,
      input.summary || null,
      input.description || null,
      input.processingTimeMinDays,
      input.processingTimeMaxDays,
      input.baseFeeCents,
      input.serviceFeeCents,
      input.currency,
      input.validityDays ?? null,
      input.maxStayDays ?? null,
      input.entryType,
      JSON.stringify(requirements),
      JSON.stringify(eligibility),
      input.isActive,
      adminUserId,
    ],
  );

  return adminGetPolicy(rows[0].id);
}

export async function updatePolicy(id, input) {
  const existing = await getAdminPolicyRow(id);
  if (!existing) throw new NotFoundError('Visa policy not found.');

  // Merge partial input over the existing policy, then run the full schema so
  // cross-field rules (e.g. min <= max processing time) are still enforced.
  const merged = createPolicySchema.parse({
    countryCode: input.countryCode ?? existing.countryCode,
    visaType: input.visaType ?? existing.visaType,
    name: input.name ?? existing.name,
    summary: input.summary !== undefined ? input.summary : existing.summary,
    description: input.description !== undefined ? input.description : existing.description,
    processingTimeMinDays: input.processingTimeMinDays ?? existing.processingMinDays,
    processingTimeMaxDays: input.processingTimeMaxDays ?? existing.processingMaxDays,
    baseFeeCents: input.baseFeeCents ?? existing.baseFeeCents,
    serviceFeeCents: input.serviceFeeCents ?? existing.serviceFeeCents,
    currency: input.currency ?? existing.currency,
    validityDays: input.validityDays !== undefined ? input.validityDays : existing.validityDays,
    maxStayDays: input.maxStayDays !== undefined ? input.maxStayDays : existing.maxStayDays,
    entryType: input.entryType ?? existing.entryType,
    requirements: input.requirements ?? existing.requirements,
    eligibility: input.eligibility ?? existing.eligibilityRules,
    isActive: input.isActive ?? existing.isActive,
  });

  const country = await getCountryByCode(merged.countryCode);
  if (!country) throw new BadRequestError('Destination country was not found.');

  const requirements = requirementsSchema.parse(merged.requirements);
  const eligibility = eligibilitySchema.parse(merged.eligibility ?? {});

  await query(
    `UPDATE visa_policies
        SET country_id = $1,
            visa_type = $2,
            name = $3,
            summary = $4,
            description = $5,
            processing_time_min_days = $6,
            processing_time_max_days = $7,
            base_fee_cents = $8,
            service_fee_cents = $9,
            currency = $10,
            validity_days = $11,
            max_stay_days = $12,
            entry_type = $13,
            requirements_json = $14::jsonb,
            eligibility_rules = $15::jsonb,
            is_active = $16,
            version = version + 1
      WHERE id = $17`,
    [
      country.id,
      merged.visaType,
      merged.name,
      merged.summary || null,
      merged.description || null,
      merged.processingTimeMinDays,
      merged.processingTimeMaxDays,
      merged.baseFeeCents,
      merged.serviceFeeCents,
      merged.currency,
      merged.validityDays ?? null,
      merged.maxStayDays ?? null,
      merged.entryType,
      JSON.stringify(requirements),
      JSON.stringify(eligibility),
      merged.isActive,
      id,
    ],
  );

  return adminGetPolicy(id);
}

/* --------------------------------------------------------------------------
 * Marketing flyer
 * ------------------------------------------------------------------------ */

/** Resolve the stored flyer for a policy (public read, any active state). */
export async function getPolicyFlyer(id) {
  const { rows } = await query(
    `SELECT p.id,
            p.flyer_storage_path  AS "storagePath",
            p.flyer_original_name AS "originalName",
            p.flyer_mime_type     AS "mimeType"
       FROM visa_policies p
      WHERE p.id = $1
        AND p.flyer_storage_path IS NOT NULL`,
    [id],
  );

  const row = rows[0];
  if (!row) throw new NotFoundError('No flyer is available for this visa.');
  return row;
}

/** Attach or replace a policy flyer. Removes the previous file after commit. */
export async function setPolicyFlyer(id, file) {
  if (!file) throw new BadRequestError('Choose a flyer image to upload.');

  const existing = await getAdminPolicyRow(id);
  if (!existing) {
    await removeFileQuietly(file.filename);
    throw new NotFoundError('Visa policy not found.');
  }

  try {
    await query(
      `UPDATE visa_policies
          SET flyer_storage_path = $1,
              flyer_original_name = $2,
              flyer_mime_type = $3,
              flyer_size_bytes = $4,
              flyer_uploaded_at = now(),
              version = version + 1
        WHERE id = $5`,
      [file.filename, file.originalname, file.mimetype, file.size, id],
    );
  } catch (err) {
    // Don't leave an orphaned upload behind if the DB write fails.
    await removeFileQuietly(file.filename);
    throw err;
  }

  if (existing.flyerStoragePath && existing.flyerStoragePath !== file.filename) {
    await removeFileQuietly(existing.flyerStoragePath);
  }

  return adminGetPolicy(id);
}

/** Detach a policy flyer and delete the stored file. */
export async function removePolicyFlyer(id) {
  const existing = await getAdminPolicyRow(id);
  if (!existing) throw new NotFoundError('Visa policy not found.');

  await query(
    `UPDATE visa_policies
        SET flyer_storage_path = NULL,
            flyer_original_name = NULL,
            flyer_mime_type = NULL,
            flyer_size_bytes = NULL,
            flyer_uploaded_at = NULL,
            version = version + 1
      WHERE id = $1`,
    [id],
  );

  if (existing.flyerStoragePath) await removeFileQuietly(existing.flyerStoragePath);

  return adminGetPolicy(id);
}

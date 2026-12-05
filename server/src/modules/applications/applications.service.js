import { query, withTransaction } from '../../config/db.js';
import {
  computeEligibility,
  findDocumentSlot,
  getDocumentSlots,
  requirementsSchema,
  validateSubmissionData,
} from '../../services/policyEngine.js';
import {
  assertTransition,
  isEditable,
  STATUS_LABELS,
} from '../../services/statusMachine.js';
import { assertWorkflowTransition } from '../../services/workflow.js';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableError,
} from '../../utils/errors.js';
import { generateReference } from '../../utils/ids.js';
import { removeFileQuietly } from '../../utils/files.js';
import { listCountryCodes } from '../countries/countries.service.js';
import { notifyStatusChange } from '../notifications/notifications.service.js';
import { listPaymentsForApplication } from '../payments/payments.repository.js';
import { getPolicyById } from '../policies/policies.service.js';

const APPLICATION_SELECT = `
  a.id,
  a.reference,
  a.status,
  a.submitted_data_json      AS "submittedData",
  a.fee_cents                AS "feeCents",
  a.currency,
  a.payment_status           AS "paymentStatus",
  a.payment_reference        AS "paymentReference",
  a.paid_at                  AS "paidAt",
  a.assigned_agent_id        AS "assignedAgentId",
  a.decision_note            AS "decisionNote",
  a.submitted_at             AS "submittedAt",
  a.decided_at               AS "decidedAt",
  a.created_at               AS "createdAt",
  a.updated_at               AS "updatedAt",
  a.user_id                  AS "userId",
  p.id                       AS "policyId",
  p.name                     AS "policyName",
  p.visa_type                AS "visaType",
  p.requirements_json        AS "requirements",
  p.eligibility_rules        AS "eligibilityRules",
  p.processing_time_min_days AS "processingMinDays",
  p.processing_time_max_days AS "processingMaxDays",
  p.is_active                AS "policyActive",
  c.code                     AS "countryCode",
  c.name                     AS "countryName",
  u.full_name                AS "applicantName",
  u.email                    AS "applicantEmail",
  u.phone                    AS "applicantPhone",
  u.nationality_code         AS "applicantNationality",
  ag.id                      AS "agentId",
  ag.full_name               AS "agentName"
`;

const APPLICATION_JOINS = `
  FROM applications a
  JOIN visa_policies p ON p.id = a.policy_id
  JOIN countries c ON c.id = p.country_id
  JOIN users u ON u.id = a.user_id
  LEFT JOIN users ag ON ag.id = a.assigned_agent_id
`;

function parseRequirements(raw) {
  const parsed = requirementsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : null;
}

function mapDocument(row) {
  return {
    id: row.id,
    slotKey: row.slotKey,
    documentType: row.documentType,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: Number(row.sizeBytes),
    status: row.status,
    rejectionReason: row.rejectionReason,
    uploadedAt: row.uploadedAt,
    verifiedAt: row.verifiedAt,
    verifiedBy: row.verifiedBy,
    downloadUrl: `/api/documents/${row.id}/download`,
  };
}

function mapHistory(row) {
  return {
    id: Number(row.id),
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    note: row.note,
    createdAt: row.createdAt,
    changedBy: row.changedByName
      ? { fullName: row.changedByName, role: row.changedByRole }
      : null,
  };
}

function mapApplicationBase(row) {
  return {
    id: row.id,
    reference: row.reference,
    status: row.status,
    statusLabel: STATUS_LABELS[row.status],
    paymentStatus: row.paymentStatus,
    paymentReference: row.paymentReference,
    paidAt: row.paidAt,
    fee: { amountCents: row.feeCents, currency: row.currency },
    submittedAt: row.submittedAt,
    decidedAt: row.decidedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    decisionNote: row.decisionNote,
    applicant: {
      id: row.userId,
      fullName: row.applicantName,
      email: row.applicantEmail,
      phone: row.applicantPhone,
      nationalityCode: row.applicantNationality,
    },
    policy: {
      id: row.policyId,
      name: row.policyName,
      visaType: row.visaType,
      country: { code: row.countryCode, name: row.countryName },
      processingTimeDays: { min: row.processingMinDays, max: row.processingMaxDays },
      isActive: row.policyActive,
    },
    assignedAgent: row.agentId ? { id: row.agentId, fullName: row.agentName } : null,
    eligibility: computeEligibility(row.eligibilityRules, row.applicantNationality),
    submittedData: row.submittedData ?? {},
    capabilities: {
      canEdit: isEditable(row.status),
      canPay: row.status === 'draft' && row.paymentStatus === 'unpaid',
      canSubmit: row.status === 'draft' && row.paymentStatus === 'paid',
      canResubmit: row.status === 'additional_info_required',
      canCancel: ['draft', 'submitted', 'additional_info_required'].includes(row.status),
    },
  };
}

async function getApplicationRow(id) {
  const { rows } = await query(
    `SELECT ${APPLICATION_SELECT} ${APPLICATION_JOINS} WHERE a.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

function assertCanView(user, row) {
  if (user.role === 'agent' || user.role === 'admin') return;
  if (row.userId !== user.id) {
    throw new ForbiddenError('You do not have access to this application.');
  }
}

function assertIsOwner(user, row) {
  if (row.userId !== user.id) {
    throw new ForbiddenError('Only the applicant can perform this action.');
  }
}

async function getDocuments(applicationId) {
  const { rows } = await query(
    `SELECT d.id,
            d.slot_key           AS "slotKey",
            d.document_type      AS "documentType",
            d.original_name      AS "originalName",
            d.mime_type          AS "mimeType",
            d.size_bytes         AS "sizeBytes",
            d.status,
            d.rejection_reason   AS "rejectionReason",
            d.created_at         AS "uploadedAt",
            d.verified_at        AS "verifiedAt",
            v.full_name          AS "verifiedBy"
       FROM documents d
       LEFT JOIN users v ON v.id = d.verified_by
      WHERE d.application_id = $1
      ORDER BY d.created_at ASC`,
    [applicationId],
  );
  return rows.map(mapDocument);
}

async function getHistory(applicationId) {
  const { rows } = await query(
    `SELECT h.id,
            h.from_status    AS "fromStatus",
            h.to_status      AS "toStatus",
            h.note,
            h.created_at     AS "createdAt",
            u.full_name      AS "changedByName",
            u.role           AS "changedByRole"
       FROM application_status_history h
       LEFT JOIN users u ON u.id = h.changed_by
      WHERE h.application_id = $1
      ORDER BY h.created_at ASC, h.id ASC`,
    [applicationId],
  );
  return rows.map(mapHistory);
}

export async function getApplicationDetail(user, id) {
  const row = await getApplicationRow(id);
  if (!row) throw new NotFoundError('Application not found.');
  assertCanView(user, row);

  const [documents, history, payments] = await Promise.all([
    getDocuments(id),
    getHistory(id),
    listPaymentsForApplication(id),
  ]);
  const payment =
    payments.find((item) => item.status === 'succeeded') ?? payments[0] ?? null;

  return {
    ...mapApplicationBase(row),
    requirements: parseRequirements(row.requirements),
    documents,
    history,
    payment,
    payments,
  };
}

export async function listMyApplications(userId, { status, page, limit }) {
  const offset = (page - 1) * limit;
  const [listResult, countResult] = await Promise.all([
    query(
      `SELECT a.id,
              a.reference,
              a.status,
              a.payment_status    AS "paymentStatus",
              a.fee_cents         AS "feeCents",
              a.currency,
              a.created_at        AS "createdAt",
              a.updated_at        AS "updatedAt",
              a.submitted_at      AS "submittedAt",
              p.name              AS "policyName",
              p.visa_type         AS "visaType",
              c.code              AS "countryCode",
              c.name              AS "countryName",
              COUNT(d.id)::int    AS "documentCount",
              COUNT(d.id) FILTER (WHERE d.status = 'rejected')::int AS "rejectedDocumentCount"
         FROM applications a
         JOIN visa_policies p ON p.id = a.policy_id
         JOIN countries c ON c.id = p.country_id
         LEFT JOIN documents d ON d.application_id = a.id
        WHERE a.user_id = $1
          AND ($2::application_status IS NULL OR a.status = $2::application_status)
        GROUP BY a.id, p.id, c.id
        ORDER BY a.created_at DESC
        LIMIT $3 OFFSET $4`,
      [userId, status ?? null, limit, offset],
    ),
    query(
      `SELECT COUNT(*)::int AS total
         FROM applications
        WHERE user_id = $1
          AND ($2::application_status IS NULL OR status = $2::application_status)`,
      [userId, status ?? null],
    ),
  ]);

  const total = countResult.rows[0]?.total ?? 0;

  return {
    items: listResult.rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      status: row.status,
      statusLabel: STATUS_LABELS[row.status],
      paymentStatus: row.paymentStatus,
      fee: { amountCents: row.feeCents, currency: row.currency },
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      submittedAt: row.submittedAt,
      documentCount: row.documentCount,
      rejectedDocumentCount: row.rejectedDocumentCount,
      policy: {
        name: row.policyName,
        visaType: row.visaType,
        country: { code: row.countryCode, name: row.countryName },
      },
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function createApplication(user, policyId) {
  if (!user.nationalityCode) {
    throw new BadRequestError(
      'Add your citizenship to your profile before starting a visa application.',
    );
  }

  const policy = await getPolicyById(policyId, { nationality: user.nationalityCode });
  if (policy.eligibility.status === 'not_eligible') {
    throw new ForbiddenError('Your citizenship is not eligible for this visa route.');
  }

  const totalFee = policy.fees.totalCents;
  const free = totalFee === 0;

  // Reference collisions are astronomically unlikely, but retry safely.
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const applicationId = await withTransaction(async (client) => {
        const { rows } = await client.query(
          `INSERT INTO applications (
             reference, user_id, policy_id, fee_cents, currency,
             payment_status, payment_reference, paid_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id`,
          [
            generateReference(),
            user.id,
            policyId,
            totalFee,
            policy.fees.currency,
            free ? 'paid' : 'unpaid',
            free ? 'NO-FEE' : null,
            free ? new Date() : null,
          ],
        );
        const id = rows[0].id;
        await client.query(
          `INSERT INTO application_status_history
             (application_id, from_status, to_status, changed_by, note)
           VALUES ($1, NULL, 'draft', $2, 'Application started')`,
          [id, user.id],
        );
        return id;
      });

      return await getApplicationDetail(user, applicationId);
    } catch (err) {
      const isReferenceCollision =
        err.code === '23505' && String(err.constraint ?? '').includes('reference');
      if (!isReferenceCollision) throw err;
    }
  }

  throw new AppError(500, 'Could not create an application reference. Please try again.');
}

export async function updateApplication(user, id, { submittedData }) {
  const row = await getApplicationRow(id);
  if (!row) throw new NotFoundError('Application not found.');
  assertIsOwner(user, row);

  if (!isEditable(row.status)) {
    throw new ConflictError('This application can no longer be edited.');
  }

  const countryCodes = await listCountryCodes();
  // Drafts may be saved incomplete; required fields are enforced on submit.
  const cleaned = validateSubmissionData(
    { requirementsJson: row.requirements },
    submittedData,
    { countryCodes, enforceRequired: false },
  );

  await query(
    'UPDATE applications SET submitted_data_json = $1::jsonb WHERE id = $2',
    [JSON.stringify(cleaned), id],
  );

  return getApplicationDetail(user, id);
}

export async function uploadDocument(user, applicationId, file, slotKey) {
  if (!file) throw new BadRequestError('Choose a file to upload.');

  try {
    const row = await getApplicationRow(applicationId);
    if (!row) throw new NotFoundError('Application not found.');
    assertIsOwner(user, row);

    if (!isEditable(row.status)) {
      throw new ConflictError('Documents cannot be changed at this stage.');
    }

    const slot = findDocumentSlot(row.requirements, slotKey);
    if (!slot) {
      throw new BadRequestError('This document slot does not exist for this visa.');
    }
    if (!slot.accept.includes(file.mimetype)) {
      throw new BadRequestError(
        `${slot.label} must be one of: ${slot.accept.join(', ')}.`,
      );
    }
    if (file.size > slot.maxSizeMB * 1024 * 1024) {
      throw new BadRequestError(`${slot.label} must be smaller than ${slot.maxSizeMB} MB.`);
    }

    const existing = await query(
      'SELECT id, storage_path FROM documents WHERE application_id = $1 AND slot_key = $2',
      [applicationId, slotKey],
    );
    const previousPath = existing.rows[0]?.storage_path ?? null;

    const { rows } = await query(
      `INSERT INTO documents (
         application_id, slot_key, document_type, original_name,
         storage_path, mime_type, size_bytes, status, uploaded_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending', $8)
       ON CONFLICT (application_id, slot_key) DO UPDATE
         SET document_type = EXCLUDED.document_type,
             original_name = EXCLUDED.original_name,
             storage_path = EXCLUDED.storage_path,
             mime_type = EXCLUDED.mime_type,
             size_bytes = EXCLUDED.size_bytes,
             status = 'pending',
             rejection_reason = NULL,
             uploaded_by = EXCLUDED.uploaded_by,
             verified_by = NULL,
             verified_at = NULL
       RETURNING id,
                 slot_key       AS "slotKey",
                 document_type  AS "documentType",
                 original_name  AS "originalName",
                 mime_type      AS "mimeType",
                 size_bytes     AS "sizeBytes",
                 status,
                 rejection_reason AS "rejectionReason",
                 created_at     AS "uploadedAt",
                 verified_at    AS "verifiedAt",
                 NULL::text     AS "verifiedBy"`,
      [
        applicationId,
        slotKey,
        slot.label,
        file.originalname,
        file.filename,
        file.mimetype,
        file.size,
        user.id,
      ],
    );

    if (previousPath && previousPath !== file.filename) {
      await removeFileQuietly(previousPath);
    }

    return mapDocument(rows[0]);
  } catch (err) {
    // Never leave orphaned uploads behind when validation or the DB fails.
    if (file?.filename) await removeFileQuietly(file.filename);
    throw err;
  }
}

export async function deleteDocument(user, applicationId, documentId) {
  const row = await getApplicationRow(applicationId);
  if (!row) throw new NotFoundError('Application not found.');
  assertIsOwner(user, row);
  if (!isEditable(row.status)) {
    throw new ConflictError('Documents cannot be changed at this stage.');
  }

  const { rows } = await query(
    `DELETE FROM documents
      WHERE id = $1 AND application_id = $2
      RETURNING storage_path`,
    [documentId, applicationId],
  );
  if (!rows[0]) throw new NotFoundError('Document not found.');

  await removeFileQuietly(rows[0].storage_path);
}

function assertRequiredDocuments(requirements, documents) {
  const slots = getDocumentSlots(requirements);
  const bySlot = new Map(documents.map((document) => [document.slotKey, document]));

  const missing = slots.filter((slot) => {
    if (!slot.required) return false;
    const document = bySlot.get(slot.key);
    return !document || document.status === 'rejected';
  });

  if (missing.length) {
    throw new AppError(422, 'Please upload all required documents before submitting.', {
      code: 'REQUIRED_DOCUMENTS',
      details: missing.map((slot) => ({
        path: slot.key,
        message: `${slot.label} is required`,
      })),
    });
  }
}

export async function submitApplication(user, id) {
  const row = await getApplicationRow(id);
  if (!row) throw new NotFoundError('Application not found.');
  assertIsOwner(user, row);

  if (row.status !== 'draft') {
    throw new ConflictError('This application has already been submitted.');
  }
  if (row.paymentStatus !== 'paid') {
    throw new BadRequestError('Pay the visa fee before submitting your application.');
  }
  if (!row.policyActive) {
    throw new ConflictError('This visa policy is no longer accepting applications.');
  }

  const eligibility = computeEligibility(row.eligibilityRules, user.nationalityCode);
  if (eligibility.status === 'not_eligible') {
    throw new ForbiddenError('Your citizenship is not eligible for this visa route.');
  }

  const countryCodes = await listCountryCodes();
  validateSubmissionData({ requirementsJson: row.requirements }, row.submittedData, {
    countryCodes,
  });

  const documents = await getDocuments(id);
  assertRequiredDocuments(row.requirements, documents);

  let historyId;
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE applications
          SET status = 'submitted',
              submitted_at = now(),
              last_status_changed_at = now()
        WHERE id = $1`,
      [id],
    );
    const { rows } = await client.query(
      `INSERT INTO application_status_history
         (application_id, from_status, to_status, changed_by, note)
       VALUES ($1, 'draft', 'submitted', $2, 'Application submitted for review')
       RETURNING id`,
      [id, user.id],
    );
    historyId = rows[0].id;
  });

  await notifyStatusChange({
    applicationId: id,
    historyId,
    fromStatus: 'draft',
    toStatus: 'submitted',
    note: 'Application submitted for review',
    changedBy: { id: user.id, fullName: user.fullName, role: user.role },
  });

  return getApplicationDetail(user, id);
}

export async function resubmitApplication(user, id) {
  const row = await getApplicationRow(id);
  if (!row) throw new NotFoundError('Application not found.');
  assertIsOwner(user, row);

  if (row.status !== 'additional_info_required') {
    throw new ConflictError('This application is not awaiting additional information.');
  }
  if (row.paymentStatus !== 'paid') {
    throw new BadRequestError('The visa fee must be paid before resubmitting.');
  }

  const countryCodes = await listCountryCodes();
  validateSubmissionData({ requirementsJson: row.requirements }, row.submittedData, {
    countryCodes,
  });

  const documents = await getDocuments(id);
  assertRequiredDocuments(row.requirements, documents);

  let historyId;
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE applications
          SET status = 'submitted',
              submitted_at = now(),
              last_status_changed_at = now()
        WHERE id = $1`,
      [id],
    );
    const { rows } = await client.query(
      `INSERT INTO application_status_history
         (application_id, from_status, to_status, changed_by, note)
       VALUES ($1, 'additional_info_required', 'submitted', $2, 'Applicant provided additional information')
       RETURNING id`,
      [id, user.id],
    );
    historyId = rows[0].id;
  });

  await notifyStatusChange({
    applicationId: id,
    historyId,
    fromStatus: 'additional_info_required',
    toStatus: 'submitted',
    note: 'Applicant provided additional information',
    changedBy: { id: user.id, fullName: user.fullName, role: user.role },
  });

  return getApplicationDetail(user, id);
}

export async function cancelApplication(user, id) {
  const row = await getApplicationRow(id);
  if (!row) throw new NotFoundError('Application not found.');
  assertIsOwner(user, row);
  assertTransition(row.status, 'cancelled');

  let historyId;
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE applications
          SET status = 'cancelled',
              last_status_changed_at = now()
        WHERE id = $1`,
      [id],
    );
    const { rows } = await client.query(
      `INSERT INTO application_status_history
         (application_id, from_status, to_status, changed_by, note)
       VALUES ($1, $2, 'cancelled', $3, 'Application withdrawn by applicant')
       RETURNING id`,
      [id, row.status, user.id],
    );
    historyId = rows[0].id;
  });

  await notifyStatusChange({
    applicationId: id,
    historyId,
    fromStatus: row.status,
    toStatus: 'cancelled',
    note: 'Application withdrawn by applicant',
    changedBy: { id: user.id, fullName: user.fullName, role: user.role },
  });

  return getApplicationDetail(user, id);
}

export async function deleteDraft(user, id) {
  const row = await getApplicationRow(id);
  if (!row) throw new NotFoundError('Application not found.');
  assertIsOwner(user, row);
  if (row.status !== 'draft') {
    throw new ConflictError('Only draft applications can be deleted.');
  }

  const { rows } = await query(
    'SELECT storage_path FROM documents WHERE application_id = $1',
    [id],
  );
  await query('DELETE FROM applications WHERE id = $1', [id]);
  await Promise.all(rows.map((document) => removeFileQuietly(document.storage_path)));
}

/* --------------------------------------------------------------------------
 * Staff review
 * ------------------------------------------------------------------------ */

export async function listApplicationsForStaff(user, filters) {
  const { status, country, q, assignedTo, page, limit } = filters;
  const conditions = [];
  const params = [];

  if (status) {
    params.push(status);
    conditions.push(`a.status = $${params.length}::application_status`);
  }
  if (country) {
    params.push(country);
    conditions.push(`c.code = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    conditions.push(
      `(a.reference ILIKE $${params.length} OR u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`,
    );
  }
  if (assignedTo === 'me') {
    params.push(user.id);
    conditions.push(`a.assigned_agent_id = $${params.length}`);
  } else if (assignedTo === 'unassigned') {
    conditions.push('a.assigned_agent_id IS NULL');
  } else if (assignedTo) {
    params.push(assignedTo);
    conditions.push(`a.assigned_agent_id = $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  params.push(limit, offset);

  const { rows } = await query(
    `SELECT a.id,
            a.reference,
            a.status,
            a.payment_status   AS "paymentStatus",
            a.fee_cents        AS "feeCents",
            a.currency,
            a.created_at       AS "createdAt",
            a.updated_at       AS "updatedAt",
            a.submitted_at     AS "submittedAt",
            p.name             AS "policyName",
            p.visa_type        AS "visaType",
            c.code             AS "countryCode",
            c.name             AS "countryName",
            u.full_name        AS "applicantName",
            u.email            AS "applicantEmail",
            u.nationality_code AS "applicantNationality",
            ag.full_name       AS "agentName",
            COUNT(*) OVER()::int AS "totalCount"
       FROM applications a
       JOIN visa_policies p ON p.id = a.policy_id
       JOIN countries c ON c.id = p.country_id
       JOIN users u ON u.id = a.user_id
       LEFT JOIN users ag ON ag.id = a.assigned_agent_id
       ${where}
      ORDER BY
        CASE WHEN a.status IN ('submitted', 'under_review', 'additional_info_required') THEN 0 ELSE 1 END,
        a.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );

  const total = rows[0]?.totalCount ?? 0;

  return {
    items: rows.map((row) => ({
      id: row.id,
      reference: row.reference,
      status: row.status,
      statusLabel: STATUS_LABELS[row.status],
      paymentStatus: row.paymentStatus,
      fee: { amountCents: row.feeCents, currency: row.currency },
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      submittedAt: row.submittedAt,
      policy: {
        name: row.policyName,
        visaType: row.visaType,
        country: { code: row.countryCode, name: row.countryName },
      },
      applicant: {
        fullName: row.applicantName,
        email: row.applicantEmail,
        nationalityCode: row.applicantNationality,
      },
      assignedAgent: row.agentName ? { fullName: row.agentName } : null,
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}

export async function updateApplicationStatus(staffUser, id, { status, note }) {
  const row = await getApplicationRow(id);
  if (!row) throw new NotFoundError('Application not found.');

  await assertWorkflowTransition(row.status, status);

  if (['rejected', 'additional_info_required'].includes(status) && !note) {
    throw new UnprocessableError(
      status === 'rejected'
        ? 'Add a decision note explaining the rejection.'
        : 'Explain what additional information is required.',
    );
  }

  const assignToAgent =
    staffUser.role === 'agent' && !row.assignedAgentId ? staffUser.id : row.assignedAgentId;
  const decided = ['approved', 'rejected'].includes(status);

  let historyId;
  await withTransaction(async (client) => {
    await client.query(
      `UPDATE applications
          SET status = $1,
              assigned_agent_id = $2,
              decision_note = COALESCE($3, decision_note),
              decided_at = CASE WHEN $4::boolean THEN now() ELSE decided_at END,
              last_status_changed_at = now()
        WHERE id = $5`,
      [status, assignToAgent, note || null, decided, id],
    );
    const { rows } = await client.query(
      `INSERT INTO application_status_history
         (application_id, from_status, to_status, changed_by, note)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [id, row.status, status, staffUser.id, note || null],
    );
    historyId = rows[0].id;
  });

  await notifyStatusChange({
    applicationId: id,
    historyId,
    fromStatus: row.status,
    toStatus: status,
    note: note || null,
    changedBy: { id: staffUser.id, fullName: staffUser.fullName, role: staffUser.role },
  });

  return getApplicationDetail(staffUser, id);
}

export async function assignApplication(adminUser, id, agentId) {
  const row = await getApplicationRow(id);
  if (!row) throw new NotFoundError('Application not found.');

  let agent = null;
  if (agentId) {
    const { rows } = await query(
      `SELECT id, full_name AS "fullName", role
         FROM users
        WHERE id = $1 AND is_active = true AND role IN ('agent', 'admin')`,
      [agentId],
    );
    agent = rows[0] ?? null;
    if (!agent) throw new BadRequestError('Select an active agent or administrator.');
  }

  await withTransaction(async (client) => {
    await client.query('UPDATE applications SET assigned_agent_id = $1 WHERE id = $2', [
      agentId,
      id,
    ]);
    await client.query(
      `INSERT INTO application_status_history
         (application_id, from_status, to_status, changed_by, note)
       VALUES ($1, $2, $2, $3, $4)`,
      [
        id,
        row.status,
        adminUser.id,
        agent ? `Assigned to ${agent.fullName}` : 'Assignment removed',
      ],
    );
  });

  return getApplicationDetail(adminUser, id);
}

export async function verifyDocument(staffUser, documentId, { status, reason }) {
  if (status === 'rejected' && !reason) {
    throw new UnprocessableError('Add a reason so the applicant knows what to fix.');
  }

  const { rows } = await query(
    `SELECT d.id, d.application_id AS "applicationId"
       FROM documents d WHERE d.id = $1`,
    [documentId],
  );
  const document = rows[0];
  if (!document) throw new NotFoundError('Document not found.');

  const { rows: updated } = await query(
    `UPDATE documents
        SET status = $1,
            rejection_reason = $2,
            verified_by = $3,
            verified_at = now()
      WHERE id = $4
      RETURNING id,
                slot_key         AS "slotKey",
                document_type    AS "documentType",
                original_name    AS "originalName",
                mime_type        AS "mimeType",
                size_bytes       AS "sizeBytes",
                status,
                rejection_reason AS "rejectionReason",
                created_at       AS "uploadedAt",
                verified_at      AS "verifiedAt",
                NULL::text       AS "verifiedBy"`,
    [status, reason || null, staffUser.id, documentId],
  );

  return {
    document: mapDocument(updated[0]),
    applicationId: document.applicationId,
  };
}

export async function getDocumentForDownload(user, documentId) {
  const { rows } = await query(
    `SELECT d.id,
            d.storage_path   AS "storagePath",
            d.original_name  AS "originalName",
            d.mime_type      AS "mimeType",
            a.user_id        AS "userId"
       FROM documents d
       JOIN applications a ON a.id = d.application_id
      WHERE d.id = $1`,
    [documentId],
  );

  const document = rows[0];
  if (!document) throw new NotFoundError('Document not found.');
  if (user.role !== 'agent' && user.role !== 'admin' && document.userId !== user.id) {
    throw new ForbiddenError('You do not have access to this document.');
  }
  return document;
}

export async function getStaffStats() {
  const [statusResult, revenueResult, recentResult, topResult, totalsResult] =
    await Promise.all([
      query('SELECT status, COUNT(*)::int AS count FROM applications GROUP BY status'),
      query(
        `SELECT COALESCE(SUM(fee_cents), 0)::bigint AS "revenueCents",
                COUNT(*) FILTER (WHERE payment_status = 'paid')::int AS "paidCount"
           FROM applications`,
      ),
      query(
        `SELECT a.id, a.reference, a.status, a.created_at AS "createdAt",
                c.code AS "countryCode", c.name AS "countryName",
                u.full_name AS "applicantName", p.name AS "policyName"
           FROM applications a
           JOIN visa_policies p ON p.id = a.policy_id
           JOIN countries c ON c.id = p.country_id
           JOIN users u ON u.id = a.user_id
          ORDER BY a.created_at DESC
          LIMIT 6`,
      ),
      query(
        `SELECT c.code, c.name, COUNT(*)::int AS count
           FROM applications a
           JOIN visa_policies p ON p.id = a.policy_id
           JOIN countries c ON c.id = p.country_id
          GROUP BY c.code, c.name
          ORDER BY count DESC
          LIMIT 5`,
      ),
      query(
        `SELECT
           (SELECT COUNT(*)::int FROM applications) AS "applications",
           (SELECT COUNT(*)::int FROM users WHERE role = 'applicant') AS "applicants",
           (SELECT COUNT(*)::int FROM visa_policies WHERE is_active) AS "policies",
           (SELECT COUNT(*)::int FROM countries WHERE is_active) AS "countries"`,
      ),
    ]);

  const statusCounts = Object.fromEntries(
    [
      'draft',
      'submitted',
      'under_review',
      'additional_info_required',
      'approved',
      'rejected',
      'cancelled',
    ].map((key) => [key, 0]),
  );
  for (const row of statusResult.rows) statusCounts[row.status] = row.count;

  const revenue = revenueResult.rows[0];

  return {
    totals: {
      ...totalsResult.rows[0],
      pendingReview:
        statusCounts.submitted + statusCounts.under_review + statusCounts.additional_info_required,
      revenueCents: Number(revenue.revenueCents),
      paidApplications: revenue.paidCount,
    },
    statusCounts,
    recentApplications: recentResult.rows,
    topDestinations: topResult.rows,
  };
}

export async function listStaffUsers({ role, search }) {
  const conditions = ['is_active = true'];
  const params = [];
  if (role) {
    params.push(role);
    conditions.push(`role = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length})`);
  }

  const { rows } = await query(
    `SELECT id, full_name AS "fullName", email, role,
            nationality_code AS "nationalityCode",
            (SELECT COUNT(*)::int FROM applications a WHERE a.assigned_agent_id = users.id) AS "assignedCount"
       FROM users
      WHERE ${conditions.join(' AND ')}
      ORDER BY role ASC, full_name ASC
      LIMIT 100`,
    params,
  );
  return rows;
}

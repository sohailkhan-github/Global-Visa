import { query } from '../../config/db.js';

export const NOTIFICATION_STATUSES = ['queued', 'sent', 'failed', 'skipped'];
export const NOTIFICATION_AUDIENCES = ['customer', 'admin', 'internal', 'routing'];

const NOTIFICATION_SELECT = `
  n.id,
  n.application_id       AS "applicationId",
  n.history_id           AS "historyId",
  n.event,
  n.from_status          AS "fromStatus",
  n.to_status            AS "toStatus",
  n.audience,
  n.recipient_email      AS "recipientEmail",
  n.recipient_name       AS "recipientName",
  n.subject,
  n.status,
  n.provider,
  n.provider_message_id  AS "providerMessageId",
  n.error,
  n.attempts,
  n.metadata,
  n.created_at           AS "createdAt",
  n.sent_at              AS "sentAt",
  a.reference            AS "applicationReference"
`;

export function mapNotification(row) {
  return {
    id: row.id,
    applicationId: row.applicationId,
    applicationReference: row.applicationReference,
    historyId: row.historyId === null || row.historyId === undefined ? null : Number(row.historyId),
    event: row.event,
    fromStatus: row.fromStatus,
    toStatus: row.toStatus,
    audience: row.audience,
    recipientEmail: row.recipientEmail,
    recipientName: row.recipientName,
    subject: row.subject,
    status: row.status,
    provider: row.provider,
    providerMessageId: row.providerMessageId,
    error: row.error,
    attempts: row.attempts,
    metadata: row.metadata ?? {},
    createdAt: row.createdAt,
    sentAt: row.sentAt,
  };
}

/** Application data needed to render a status-change email. */
export async function getNotificationContext(applicationId) {
  const { rows } = await query(
    `SELECT a.id,
            a.reference,
            a.status,
            a.decision_note       AS "decisionNote",
            a.user_id             AS "userId",
            u.email               AS "applicantEmail",
            u.full_name           AS "applicantName",
            u.phone               AS "applicantPhone",
            p.name                AS "policyName",
            p.visa_type           AS "visaType",
            c.code                AS "countryCode",
            c.name                AS "countryName",
            ag.id                 AS "assignedAgentId",
            ag.email              AS "assignedAgentEmail",
            ag.full_name          AS "assignedAgentName",
            ag.is_active          AS "assignedAgentActive"
       FROM applications a
       JOIN users u ON u.id = a.user_id
       JOIN visa_policies p ON p.id = a.policy_id
       JOIN countries c ON c.id = p.country_id
       LEFT JOIN users ag ON ag.id = a.assigned_agent_id
      WHERE a.id = $1`,
    [applicationId],
  );
  return rows[0] ?? null;
}

/** Active internal users who should receive status-change notifications. */
export async function listInternalRecipients() {
  const { rows } = await query(
    `SELECT id, email, full_name AS "fullName", role
       FROM users
      WHERE is_active = true
        AND role IN ('admin', 'agent')
      ORDER BY role, full_name`,
  );
  return rows;
}

/**
 * Insert one outbox row. The partial unique index on (history_id,
 * recipient_email) makes this idempotent for a given status event.
 * @returns {Promise<string|null>} inserted id, or null when it already exists
 */
export async function insertNotification({
  applicationId,
  historyId,
  event,
  fromStatus,
  toStatus,
  audience,
  recipientEmail,
  recipientName,
  subject,
  provider,
  metadata,
}) {
  const { rows } = await query(
    `INSERT INTO email_notifications (
       application_id, history_id, event, from_status, to_status, audience,
       recipient_email, recipient_name, subject, status, provider, metadata
     ) VALUES (
       $1, $2, $3, $4, $5, $6,
       $7, $8, $9, 'queued', $10, $11::jsonb
     )
     ON CONFLICT (history_id, recipient_email) WHERE history_id IS NOT NULL
     DO NOTHING
     RETURNING id`,
    [
      applicationId,
      historyId ?? null,
      event,
      fromStatus ?? null,
      toStatus,
      audience,
      recipientEmail,
      recipientName ?? null,
      subject,
      provider,
      JSON.stringify(metadata ?? {}),
    ],
  );
  return rows[0]?.id ?? null;
}

export async function markNotificationSent(id, { provider, providerMessageId }) {
  const { rows } = await query(
    `UPDATE email_notifications
        SET status = 'sent',
            provider = $2,
            provider_message_id = $3,
            error = NULL,
            attempts = attempts + 1,
            sent_at = now()
      WHERE id = $1
      RETURNING id`,
    [id, provider, providerMessageId ?? null],
  );
  return rows[0] ?? null;
}

export async function markNotificationFailed(id, { provider, error }) {
  const { rows } = await query(
    `UPDATE email_notifications
        SET status = 'failed',
            provider = $2,
            error = $3,
            attempts = attempts + 1
      WHERE id = $1
      RETURNING id`,
    [id, provider, String(error ?? 'Unknown delivery error').slice(0, 1000)],
  );
  return rows[0] ?? null;
}

export async function markNotificationSkipped(id, { provider, reason }) {
  const { rows } = await query(
    `UPDATE email_notifications
        SET status = 'skipped',
            provider = $2,
            error = $3,
            attempts = attempts + 1
      WHERE id = $1
      RETURNING id`,
    [id, provider, String(reason ?? 'Email delivery disabled').slice(0, 1000)],
  );
  return rows[0] ?? null;
}

export async function getNotificationById(id) {
  const { rows } = await query(
    `SELECT ${NOTIFICATION_SELECT}
       FROM email_notifications n
       JOIN applications a ON a.id = n.application_id
      WHERE n.id = $1`,
    [id],
  );
  return rows[0] ? mapNotification(rows[0]) : null;
}

export async function listNotifications({ applicationId, status, search, page, limit }) {
  const conditions = [];
  const params = [];

  if (applicationId) {
    params.push(applicationId);
    conditions.push(`n.application_id = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`n.status = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(
      `(n.recipient_email ILIKE $${params.length} OR n.subject ILIKE $${params.length} OR a.reference ILIKE $${params.length})`,
    );
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [itemsResult, countResult, statsResult] = await Promise.all([
    query(
      `SELECT ${NOTIFICATION_SELECT}
         FROM email_notifications n
         JOIN applications a ON a.id = n.application_id
         ${where}
         ORDER BY n.created_at DESC, n.id DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    ),
    query(
      `SELECT COUNT(*)::int AS total
         FROM email_notifications n
         JOIN applications a ON a.id = n.application_id
         ${where}`,
      params,
    ),
    query(
      `SELECT status, COUNT(*)::int AS count
         FROM email_notifications
        GROUP BY status`,
    ),
  ]);

  const total = countResult.rows[0]?.total ?? 0;
  return {
    items: itemsResult.rows.map(mapNotification),
    stats: Object.fromEntries(statsResult.rows.map((row) => [row.status, row.count])),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/** All notifications for one application (used by the admin detail card). */
export async function listNotificationsForApplication(applicationId, limit = 50) {
  const { rows } = await query(
    `SELECT ${NOTIFICATION_SELECT}
       FROM email_notifications n
       JOIN applications a ON a.id = n.application_id
      WHERE n.application_id = $1
      ORDER BY n.created_at DESC, n.id DESC
      LIMIT $2`,
    [applicationId, limit],
  );
  return rows.map(mapNotification);
}

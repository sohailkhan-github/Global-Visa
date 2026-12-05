import { env } from '../../config/env.js';
import { ConflictError, NotFoundError } from '../../utils/errors.js';
import { describeTransport, sendEmail } from './emailTransport.js';
import { buildStatusChangeEmail } from './emailTemplates.js';
import {
  getNotificationById,
  getNotificationContext,
  insertNotification,
  listInternalRecipients,
  listNotifications,
  listNotificationsForApplication,
  markNotificationFailed,
  markNotificationSent,
  markNotificationSkipped,
} from './notifications.repository.js';

const EVENT = 'status_changed';

function normaliseEmail(value) {
  return String(value ?? '').trim().toLowerCase();
}

function configuredInternalEmails() {
  return env.NOTIFICATION_INTERNAL_EMAILS.split(',')
    .map((value) => normaliseEmail(value))
    .filter((value) => value.includes('@'));
}

/**
 * Recipient policy:
 *  - customer  → the applicant who owns the application
 *  - admin     → every active administrator
 *  - internal  → the assigned officer, every active agent (sub-user) and any
 *                extra addresses in NOTIFICATION_INTERNAL_EMAILS
 *  - routing   → the central mailbox (default visa@bookingnavigation.com)
 *
 * Addresses are deduplicated case-insensitively; the first, most specific
 * audience wins so the same person never receives two copies.
 */
function resolveRecipients(context, staff) {
  const recipients = [];
  const seen = new Set();

  const add = (audience, email, name) => {
    const key = normaliseEmail(email);
    if (!key || !key.includes('@') || seen.has(key)) return;
    seen.add(key);
    recipients.push({ audience, email: key, name: name ?? null });
  };

  add('customer', context.applicantEmail, context.applicantName);

  for (const member of staff.filter((user) => user.role === 'admin')) {
    add('admin', member.email, member.fullName);
  }

  if (context.assignedAgentActive && context.assignedAgentEmail) {
    add('internal', context.assignedAgentEmail, context.assignedAgentName);
  }
  for (const member of staff.filter((user) => user.role === 'agent')) {
    add('internal', member.email, member.fullName);
  }
  for (const email of configuredInternalEmails()) {
    add('internal', email, null);
  }

  add('routing', env.EMAIL_ROUTING_ADDRESS, 'VisaFlow routing');

  return recipients;
}

async function deliver({ notificationId, recipient, subject, html, text }) {
  const provider = env.EMAIL_TRANSPORT;

  if (!env.EMAIL_ENABLED) {
    await markNotificationSkipped(notificationId, {
      provider,
      reason: 'EMAIL_ENABLED=false',
    });
    return { status: 'skipped' };
  }

  try {
    const result = await sendEmail({
      to: recipient.email,
      toName: recipient.name,
      subject,
      html,
      text,
    });
    await markNotificationSent(notificationId, result);
    return { status: 'sent', ...result };
  } catch (err) {
    await markNotificationFailed(notificationId, { provider, error: err.message });
    console.error(
      `[notifications] Delivery failed for ${recipient.email}: ${err.message}`,
    );
    return { status: 'failed', error: err.message };
  }
}

/**
 * Create and deliver one email per resolved recipient. Never throws for
 * delivery errors — each attempt is recorded in `email_notifications`.
 */
export async function dispatchStatusChange({
  applicationId,
  historyId,
  fromStatus,
  toStatus,
  note = null,
  changedBy = null,
}) {
  const context = await getNotificationContext(applicationId);
  if (!context) {
    return { applicationId, skipped: 'application_not_found', sent: 0, failed: 0 };
  }

  const staff = await listInternalRecipients();
  const recipients = resolveRecipients(context, staff);
  const summary = {
    applicationId,
    reference: context.reference,
    fromStatus,
    toStatus,
    sent: 0,
    failed: 0,
    skipped: 0,
    duplicates: 0,
    recipients: [],
  };

  for (const recipient of recipients) {
    const { subject, html, text } = buildStatusChangeEmail({
      audience: recipient.audience,
      recipient,
      application: context,
      fromStatus,
      toStatus,
      note,
      changedBy,
    });

    const notificationId = await insertNotification({
      applicationId,
      historyId,
      event: EVENT,
      fromStatus,
      toStatus,
      audience: recipient.audience,
      recipientEmail: recipient.email,
      recipientName: recipient.name,
      subject,
      provider: env.EMAIL_TRANSPORT,
      metadata: {
        note,
        changedBy,
        routingAddress: env.EMAIL_ROUTING_ADDRESS,
      },
    });

    if (!notificationId) {
      summary.duplicates += 1;
      continue;
    }

    const result = await deliver({ notificationId, recipient, subject, html, text });
    if (result.status === 'sent') summary.sent += 1;
    else if (result.status === 'failed') summary.failed += 1;
    else summary.skipped += 1;

    summary.recipients.push({
      audience: recipient.audience,
      email: recipient.email,
      status: result.status,
    });
  }

  return summary;
}

/**
 * Safe wrapper used by the application workflow. Email must never break a
 * status transition, so any unexpected error is logged and swallowed.
 */
export async function notifyStatusChange(input) {
  try {
    return await dispatchStatusChange(input);
  } catch (err) {
    console.error('[notifications] Status notification failed:', err);
    return null;
  }
}

export async function listEmailNotifications(filters) {
  return listNotifications(filters);
}

export async function getApplicationEmailNotifications(applicationId, limit = 50) {
  return listNotificationsForApplication(applicationId, limit);
}

export async function resendEmailNotification(id) {
  if (!env.EMAIL_ENABLED) {
    throw new ConflictError('Email delivery is disabled by configuration.');
  }

  const notification = await getNotificationById(id);
  if (!notification) throw new NotFoundError('Notification not found.');

  const context = await getNotificationContext(notification.applicationId);
  if (!context) throw new NotFoundError('Application not found.');

  const metadata = notification.metadata ?? {};
  const recipient = {
    email: notification.recipientEmail,
    name: notification.recipientName,
  };
  const { subject, html, text } = buildStatusChangeEmail({
    audience: notification.audience,
    recipient,
    application: context,
    fromStatus: notification.fromStatus,
    toStatus: notification.toStatus,
    note: metadata.note ?? null,
    changedBy: metadata.changedBy ?? null,
  });

  const provider = env.EMAIL_TRANSPORT;
  try {
    const result = await sendEmail({
      to: recipient.email,
      toName: recipient.name,
      subject,
      html,
      text,
    });
    await markNotificationSent(id, result);
  } catch (err) {
    await markNotificationFailed(id, { provider, error: err.message });
    throw new ConflictError(`Email could not be sent: ${err.message}`);
  }

  return getNotificationById(id);
}

export function getEmailSettings() {
  return {
    ...describeTransport(),
    internalRecipients: configuredInternalEmails().length,
    audiences: ['customer', 'admin', 'internal', 'routing'],
  };
}

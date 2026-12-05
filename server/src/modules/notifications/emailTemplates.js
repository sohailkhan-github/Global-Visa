import { env } from '../../config/env.js';
import { STATUS_LABELS } from '../../services/statusMachine.js';

const STATUS_TONES = {
  approved: { bg: '#ecfdf5', border: '#a7f3d0', text: '#065f46' },
  rejected: { bg: '#fff1f2', border: '#fecdd3', text: '#9f1239' },
  cancelled: { bg: '#f8fafc', border: '#e2e8f0', text: '#475569' },
  additional_info_required: { bg: '#fff7ed', border: '#fed7aa', text: '#9a3412' },
  under_review: { bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af' },
  submitted: { bg: '#fffbeb', border: '#fde68a', text: '#92400e' },
  draft: { bg: '#f8fafc', border: '#e2e8f0', text: '#475569' },
};

const CUSTOMER_MESSAGES = {
  submitted: 'Your application has been received and is queued for review.',
  under_review: 'A visa officer has started reviewing your application.',
  additional_info_required:
    'We need more information before we can continue. Please sign in, review the note below and update your application.',
  approved: 'Good news — your application has been approved.',
  rejected:
    'We are sorry — your application was not approved. The decision note below explains why.',
  cancelled: 'Your application has been withdrawn and is now cancelled.',
  draft: 'Your application is being prepared.',
};

const INTERNAL_MESSAGES = {
  submitted: 'The applicant submitted the application and it is ready for triage.',
  under_review: 'Review has started on this application.',
  additional_info_required: 'The applicant has been asked for more information.',
  approved: 'The application was approved.',
  rejected: 'The application was rejected.',
  cancelled: 'The application was withdrawn by the applicant.',
  draft: 'The application is in draft.',
};

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function labelFor(status) {
  return STATUS_LABELS[status] ?? status ?? '—';
}

function audienceGreeting(audience, recipientName, applicantName) {
  if (audience === 'customer') return `Dear ${recipientName || applicantName || 'applicant'},`;
  if (audience === 'admin') return `Hello ${recipientName || 'administrator'},`;
  if (audience === 'internal') return `Hello ${recipientName || 'team member'},`;
  return 'Routing copy,';
}

function audienceIntro(audience, toStatus, application) {
  if (audience === 'customer') {
    return CUSTOMER_MESSAGES[toStatus] ?? 'The status of your application has changed.';
  }
  if (audience === 'admin') {
    return `An application you administer changed status. ${
      INTERNAL_MESSAGES[toStatus] ?? ''
    }`.trim();
  }
  if (audience === 'internal') {
    return `An application in the internal queue changed status. ${
      INTERNAL_MESSAGES[toStatus] ?? ''
    }`.trim();
  }
  return `Central routing copy for ${application.reference}: ${
    INTERNAL_MESSAGES[toStatus] ?? 'status changed.'
  }`;
}

function subjectFor(audience, application, toStatus) {
  const label = labelFor(toStatus);
  if (audience === 'customer') {
    return `Your visa application ${application.reference} is now ${label}`;
  }
  if (audience === 'admin') {
    return `[VisaFlow] ${application.reference} moved to ${label}`;
  }
  if (audience === 'internal') {
    return `[VisaFlow] Action: ${application.reference} moved to ${label}`;
  }
  return `[Routing] ${application.reference} moved to ${label}`;
}

function detailRow(label, value) {
  return `<tr>
    <td style="padding:6px 0;color:#64748b;font-size:13px;vertical-align:top;width:38%">${escapeHtml(
      label,
    )}</td>
    <td style="padding:6px 0;color:#0f172a;font-size:13px;font-weight:600">${escapeHtml(
      value ?? '—',
    )}</td>
  </tr>`;
}

/**
 * Build the subject, HTML body and plain-text fallback for a status change.
 *
 * @param {object} input
 * @param {'customer'|'admin'|'internal'|'routing'} input.audience
 * @param {{email: string, name?: string}} input.recipient
 * @param {object} input.application
 * @param {string|null} input.fromStatus
 * @param {string} input.toStatus
 * @param {string|null} [input.note]
 * @param {{fullName?: string, role?: string}|null} [input.changedBy]
 */
export function buildStatusChangeEmail({
  audience,
  recipient,
  application,
  fromStatus,
  toStatus,
  note,
  changedBy,
}) {
  const isCustomer = audience === 'customer';
  const link = isCustomer
    ? `${env.APP_BASE_URL}/applications/${application.id}`
    : `${env.APP_BASE_URL}/admin/applications/${application.id}`;
  const linkLabel = isCustomer ? 'View your application' : 'Open in the operations console';
  const tone = STATUS_TONES[toStatus] ?? STATUS_TONES.draft;
  const toLabel = labelFor(toStatus);
  const fromLabel = fromStatus ? labelFor(fromStatus) : null;
  const subject = subjectFor(audience, application, toStatus);
  const greeting = audienceGreeting(audience, recipient.name, application.applicantName);
  const intro = audienceIntro(audience, toStatus, application);
  const changedByLine = changedBy?.fullName
    ? `${changedBy.fullName}${changedBy.role ? ` (${changedBy.role})` : ''}`
    : 'System';

  const noteBlock = note
    ? `<div style="margin:18px 0;padding:14px 16px;border-left:4px solid ${tone.border};background:${tone.bg};border-radius:8px">
        <p style="margin:0 0 4px;color:${tone.text};font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em">${
          isCustomer ? 'Note from the visa team' : 'Decision / internal note'
        }</p>
        <p style="margin:0;color:${tone.text};font-size:14px;line-height:1.6;white-space:pre-wrap">${escapeHtml(
          note,
        )}</p>
      </div>`
    : '';

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px 12px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
    <div style="max-width:620px;margin:0 auto">
      <div style="background:#0f172a;padding:22px 26px;border-radius:16px 16px 0 0">
        <p style="margin:0;color:#ffffff;font-size:20px;font-weight:800;letter-spacing:-0.02em">VisaFlow</p>
        <p style="margin:4px 0 0;color:#93c5fd;font-size:11px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase">Visa status update</p>
      </div>
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 16px 16px;padding:26px">
        <p style="margin:0 0 12px;color:#0f172a;font-size:15px;line-height:1.6">${escapeHtml(greeting)}</p>
        <p style="margin:0 0 18px;color:#334155;font-size:14px;line-height:1.65">${escapeHtml(intro)}</p>

        <div style="display:inline-block;padding:8px 14px;border-radius:999px;background:${tone.bg};border:1px solid ${tone.border};color:${tone.text};font-size:13px;font-weight:700">
          ${escapeHtml(application.reference)} &nbsp;·&nbsp; ${escapeHtml(toLabel)}
        </div>

        <table style="width:100%;margin-top:20px;border-collapse:collapse;border-top:1px solid #e2e8f0">
          ${detailRow('Application', application.reference)}
          ${detailRow('Destination', `${application.countryName} (${application.countryCode})`)}
          ${detailRow('Visa route', application.policyName)}
          ${detailRow('Applicant', application.applicantName)}
          ${!isCustomer ? detailRow('Applicant email', application.applicantEmail) : ''}
          ${!isCustomer && application.assignedAgentName ? detailRow('Assigned officer', application.assignedAgentName) : ''}
          ${fromLabel ? detailRow('Previous status', fromLabel) : ''}
          ${detailRow('New status', toLabel)}
          ${!isCustomer ? detailRow('Changed by', changedByLine) : ''}
          ${detailRow('Updated', new Date().toUTCString())}
        </table>

        ${noteBlock}

        <a href="${escapeHtml(link)}" style="display:inline-block;margin-top:8px;padding:12px 20px;border-radius:10px;background:#1d4ed8;color:#ffffff;font-size:14px;font-weight:700;text-decoration:none">${escapeHtml(
          linkLabel,
        )}</a>

        <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e2e8f0;color:#94a3b8;font-size:11px;line-height:1.6">
          This is an automated transactional email from VisaFlow. Replies are routed to
          ${escapeHtml(env.EMAIL_ROUTING_ADDRESS)}. If you were not expecting this message, contact
          that address.
        </p>
      </div>
    </div>
  </body>
</html>`;

  const textLines = [
    'VisaFlow - visa status update',
    '',
    greeting,
    intro,
    '',
    `Application: ${application.reference}`,
    `Destination: ${application.countryName} (${application.countryCode})`,
    `Visa route: ${application.policyName}`,
    `Applicant: ${application.applicantName}`,
    !isCustomer ? `Applicant email: ${application.applicantEmail}` : null,
    !isCustomer && application.assignedAgentName
      ? `Assigned officer: ${application.assignedAgentName}`
      : null,
    fromLabel ? `Previous status: ${fromLabel}` : null,
    `New status: ${toLabel}`,
    !isCustomer ? `Changed by: ${changedByLine}` : null,
    `Updated: ${new Date().toUTCString()}`,
    note ? `\nNote: ${note}` : null,
    '',
    `${linkLabel}: ${link}`,
    '',
    `Automated message. Replies are routed to ${env.EMAIL_ROUTING_ADDRESS}.`,
  ];

  return {
    subject,
    html,
    text: textLines.filter((line) => line !== null).join('\n'),
  };
}

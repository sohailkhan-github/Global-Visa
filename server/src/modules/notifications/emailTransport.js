import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

/**
 * Provider-agnostic transactional email transport.
 *
 * Two transports are supported:
 *  - `log`  — writes a structured line to stdout (default for local demos).
 *  - `smtp` — sends through any SMTP relay via nodemailer (SES, Postmark,
 *             Mailgun, SendGrid, Google Workspace, Microsoft 365, …).
 *
 * Swapping providers only requires environment variables; no application code
 * changes. Delivery is recorded per recipient in `email_notifications`.
 */

let smtpTransport;

function getSmtpTransport() {
  if (!smtpTransport) {
    smtpTransport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      auth:
        env.SMTP_USER && env.SMTP_PASS
          ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
          : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  return smtpTransport;
}

/**
 * Send one email.
 * @param {{to: string, toName?: string, subject: string, html: string, text: string}} message
 * @returns {Promise<{provider: string, messageId: string}>}
 */
export async function sendEmail({ to, toName, subject, html, text }) {
  const from = env.EMAIL_FROM;
  const replyTo = env.EMAIL_REPLY_TO || env.EMAIL_ROUTING_ADDRESS;

  if (env.EMAIL_TRANSPORT === 'smtp') {
    const info = await getSmtpTransport().sendMail({
      from,
      to: toName ? { name: toName, address: to } : to,
      replyTo,
      subject,
      html,
      text,
    });
    return { provider: 'smtp', messageId: info.messageId ?? '' };
  }

  // Log transport: never touches the network, but records the full message so
  // developers can verify routing without an SMTP account.
  const messageId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  console.info(
    `[email:log] ${JSON.stringify({
      to,
      toName: toName ?? null,
      from,
      replyTo,
      subject,
      messageId,
      preview: text.split('\n').slice(0, 2).join(' ').slice(0, 160),
    })}`,
  );
  return { provider: 'log', messageId };
}

/** Human-readable summary of the active transport (never exposes secrets). */
export function describeTransport() {
  return {
    enabled: env.EMAIL_ENABLED,
    transport: env.EMAIL_TRANSPORT,
    from: env.EMAIL_FROM,
    routingAddress: env.EMAIL_ROUTING_ADDRESS,
    replyTo: env.EMAIL_REPLY_TO || env.EMAIL_ROUTING_ADDRESS,
    smtpHost: env.EMAIL_TRANSPORT === 'smtp' ? env.SMTP_HOST : null,
  };
}

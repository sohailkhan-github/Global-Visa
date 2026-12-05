import { query } from '../../config/db.js';

export const PAYMENT_METHOD_LABELS = {
  credit_card: 'Credit card',
  debit_card: 'Debit card',
  net_banking: 'Net banking',
  upi: 'UPI',
};

export const PAYMENT_RECORD_STATUS_LABELS = {
  initiated: 'Initiated',
  succeeded: 'Succeeded',
  failed: 'Failed',
  refunded: 'Refunded',
};

const PAYMENT_SELECT = `
  p.id,
  p.application_id       AS "applicationId",
  p.method,
  p.status,
  p.amount_cents         AS "amountCents",
  p.currency,
  p.gateway,
  p.gateway_reference    AS "gatewayReference",
  p.bank_code            AS "bankCode",
  p.bank_name            AS "bankName",
  p.card_brand           AS "cardBrand",
  p.card_last4           AS "cardLast4",
  p.cardholder_name      AS "cardholderName",
  p.upi_vpa_masked       AS "upiVpaMasked",
  p.failure_code         AS "failureCode",
  p.failure_message      AS "failureMessage",
  p.completed_at         AS "completedAt",
  p.created_at           AS "createdAt"
`;

export function mapPayment(row) {
  return {
    id: row.id,
    applicationId: row.applicationId,
    method: row.method,
    methodLabel: PAYMENT_METHOD_LABELS[row.method] ?? row.method,
    status: row.status,
    statusLabel: PAYMENT_RECORD_STATUS_LABELS[row.status] ?? row.status,
    amount: { amountCents: row.amountCents, currency: row.currency },
    gateway: row.gateway,
    reference: row.gatewayReference,
    bank: row.bankCode ? { code: row.bankCode, name: row.bankName } : null,
    card: row.cardLast4
      ? {
          brand: row.cardBrand,
          last4: row.cardLast4,
          cardholderName: row.cardholderName,
        }
      : null,
    upi: row.upiVpaMasked ? { vpaMasked: row.upiVpaMasked } : null,
    failure: row.failureCode
      ? { code: row.failureCode, message: row.failureMessage }
      : null,
    completedAt: row.completedAt,
    createdAt: row.createdAt,
  };
}

export async function listPaymentsForApplication(applicationId) {
  const { rows } = await query(
    `SELECT ${PAYMENT_SELECT}
       FROM payments p
      WHERE p.application_id = $1
      ORDER BY p.created_at DESC, p.id DESC`,
    [applicationId],
  );
  return rows.map(mapPayment);
}

/** Minimal application row used to validate and price a payment. */
export async function getPaymentContext(applicationId) {
  const { rows } = await query(
    `SELECT a.id,
            a.reference,
            a.user_id          AS "userId",
            a.status,
            a.payment_status   AS "paymentStatus",
            a.payment_reference AS "paymentReference",
            a.fee_cents        AS "feeCents",
            a.currency,
            c.code             AS "countryCode",
            c.name             AS "countryName",
            p.name             AS "policyName",
            p.visa_type        AS "visaType"
       FROM applications a
       JOIN visa_policies p ON p.id = a.policy_id
       JOIN countries c ON c.id = p.country_id
      WHERE a.id = $1`,
    [applicationId],
  );
  return rows[0] ?? null;
}

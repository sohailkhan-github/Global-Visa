import { withTransaction } from '../../config/db.js';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnprocessableError,
} from '../../utils/errors.js';
import { getApplicationDetail } from '../applications/applications.service.js';
import {
  CARD_BRANDS,
  UPI_APPS,
  findBank,
  getBanksForCountry,
  isUpiEnabled,
} from './paymentBanks.js';
import { TEST_CARDS, processSandboxPayment } from './paymentGateway.js';
import {
  getPaymentContext,
  listPaymentsForApplication,
  mapPayment,
} from './payments.repository.js';

const GATEWAY = 'sandbox';

function assertOwner(user, row) {
  if (row.userId !== user.id) {
    throw new ForbiddenError('Only the applicant can pay for this application.');
  }
}

function assertCanView(user, row) {
  if (user.role === 'agent' || user.role === 'admin') return;
  if (row.userId !== user.id) {
    throw new ForbiddenError('You do not have access to this application.');
  }
}

function upiDisabledReason(countryCode) {
  return `UPI is available only for applications to India, the UAE and Vietnam. This application is for ${countryCode}.`;
}

export async function getPaymentOptions(user, id) {
  const row = await getPaymentContext(id);
  if (!row) throw new NotFoundError('Application not found.');
  assertOwner(user, row);

  const { banks, source } = getBanksForCountry(row.countryCode);
  const upiEnabled = isUpiEnabled(row.countryCode);
  const attempts = await listPaymentsForApplication(id);

  return {
    application: {
      id: row.id,
      reference: row.reference,
      status: row.status,
      paymentStatus: row.paymentStatus,
      paymentReference: row.paymentReference,
      amount: { amountCents: row.feeCents, currency: row.currency },
      country: { code: row.countryCode, name: row.countryName },
      policy: { name: row.policyName, visaType: row.visaType },
    },
    methods: [
      {
        id: 'credit_card',
        label: 'Credit card',
        description: 'Pay with Visa, Mastercard, American Express, Discover, JCB or RuPay.',
        enabled: true,
        brands: CARD_BRANDS,
      },
      {
        id: 'debit_card',
        label: 'Debit card',
        description: 'Pay directly from your bank account using a debit card.',
        enabled: true,
        brands: CARD_BRANDS,
      },
      {
        id: 'net_banking',
        label: 'Net banking',
        description:
          source === 'country'
            ? `Choose from banks in ${row.countryName}.`
            : 'Choose from participating international banks.',
        enabled: banks.length > 0,
        banks,
        banksSource: source,
      },
      {
        id: 'upi',
        label: 'UPI',
        description: 'Pay with Google Pay, PhonePe, Paytm, BHIM UPI or Amazon Pay.',
        enabled: upiEnabled,
        disabledReason: upiEnabled ? null : upiDisabledReason(row.countryCode),
        apps: upiEnabled ? UPI_APPS : [],
      },
    ],
    gateway: {
      provider: GATEWAY,
      mode: 'test',
      message:
        'Sandbox gateway — no real money moves. Use the test values shown in the checkout.',
      testCards: TEST_CARDS,
      testUpi: { success: 'success@upi', failure: 'fail@upi' },
    },
    attempts,
  };
}

function methodDetails(payload) {
  if (payload.method === 'credit_card' || payload.method === 'debit_card') {
    return {
      cardholderName: payload.cardholderName,
      cardNumber: payload.cardNumber,
      expiry: payload.expiry,
      cvv: payload.cvv,
      saveCard: payload.saveCard ?? false,
    };
  }
  if (payload.method === 'upi') return { upiId: payload.upiId };
  return {};
}

export async function payApplication(user, id, payload) {
  const row = await getPaymentContext(id);
  if (!row) throw new NotFoundError('Application not found.');
  assertOwner(user, row);

  if (row.status !== 'draft') {
    throw new ConflictError('Payment can only be made while the application is a draft.');
  }
  if (row.paymentStatus === 'paid') {
    throw new ConflictError('This application has already been paid.');
  }
  if (row.feeCents <= 0) {
    throw new ConflictError('This application does not require a payment.');
  }

  let bank = null;
  if (payload.method === 'net_banking') {
    bank = findBank(row.countryCode, payload.bankCode);
    if (!bank) {
      throw new UnprocessableError(
        `Select a bank available for applications to ${row.countryName}.`,
        [{ path: 'bankCode', message: 'This bank is not available for the destination country.' }],
      );
    }
  }

  if (payload.method === 'upi' && !isUpiEnabled(row.countryCode)) {
    throw new AppError(422, upiDisabledReason(row.countryCode), {
      code: 'UPI_NOT_AVAILABLE',
      details: [{ path: 'method', message: 'UPI is not enabled for this destination.' }],
    });
  }

  const details = methodDetails(payload);
  const result = processSandboxPayment({
    method: payload.method,
    amountCents: row.feeCents,
    currency: row.currency,
    countryCode: row.countryCode,
    details,
    bank,
  });

  const payment = await withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO payments (
         application_id, user_id, method, status, amount_cents, currency,
         gateway, gateway_reference, bank_code, bank_name, card_brand, card_last4,
         cardholder_name, upi_vpa_masked, failure_code, failure_message,
         metadata, completed_at
       ) VALUES (
         $1, $2, $3, $4, $5, $6,
         $7, $8, $9, $10, $11, $12,
         $13, $14, $15, $16,
         $17::jsonb, $18
       ) RETURNING id, created_at AS "createdAt"`,
      [
        row.id,
        user.id,
        payload.method,
        result.status,
        row.feeCents,
        row.currency,
        GATEWAY,
        result.reference,
        result.bank?.code ?? null,
        result.bank?.name ?? null,
        result.card?.brand ?? null,
        result.card?.last4 ?? null,
        result.card?.cardholderName ?? null,
        result.upi?.vpaMasked ?? null,
        result.failure?.code ?? null,
        result.failure?.message ?? null,
        JSON.stringify({
          countryCode: row.countryCode,
          cardType: result.card?.cardType ?? null,
          sandbox: true,
        }),
        result.completedAt,
      ],
    );

    if (result.status === 'succeeded') {
      await client.query(
        `UPDATE applications
            SET payment_status = 'paid',
                payment_reference = $1,
                paid_at = $2
          WHERE id = $3`,
        [result.reference, result.completedAt, row.id],
      );
    }

    return mapPayment({
      id: rows[0].id,
      applicationId: row.id,
      method: payload.method,
      status: result.status,
      amountCents: row.feeCents,
      currency: row.currency,
      gateway: GATEWAY,
      gatewayReference: result.reference,
      bankCode: result.bank?.code ?? null,
      bankName: result.bank?.name ?? null,
      cardBrand: result.card?.brand ?? null,
      cardLast4: result.card?.last4 ?? null,
      cardholderName: result.card?.cardholderName ?? null,
      upiVpaMasked: result.upi?.vpaMasked ?? null,
      failureCode: result.failure?.code ?? null,
      failureMessage: result.failure?.message ?? null,
      completedAt: result.completedAt,
      createdAt: rows[0].createdAt,
    });
  });

  if (result.status !== 'succeeded') {
    throw new AppError(402, result.failure.message, {
      code: 'PAYMENT_DECLINED',
      details: { payment, failure: result.failure },
    });
  }

  return {
    payment,
    application: await getApplicationDetail(user, id),
  };
}

export async function listPayments(user, id) {
  const row = await getPaymentContext(id);
  if (!row) throw new NotFoundError('Application not found.');
  assertCanView(user, row);
  return { items: await listPaymentsForApplication(id) };
}

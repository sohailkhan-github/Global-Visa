import { generatePaymentReference } from '../../utils/ids.js';

/**
 * Provider-agnostic sandbox gateway.
 *
 * The rest of the application only depends on `processSandboxPayment`. To move
 * to a live PSP, replace this file with an adapter that creates a payment
 * intent, then verify the provider webhook server-side before marking an
 * application paid. No real money moves here.
 */

export const TEST_CARDS = [
  { number: '4242 4242 4242 4242', brand: 'Visa', outcome: 'Success' },
  { number: '5555 5555 5555 4444', brand: 'Mastercard', outcome: 'Success' },
  { number: '3782 822463 10005', brand: 'American Express', outcome: 'Success' },
  { number: '6011 1111 1111 1117', brand: 'Discover', outcome: 'Success' },
  { number: '4000 0000 0000 0002', brand: 'Visa', outcome: 'Declined' },
  { number: '4000 0000 0000 9995', brand: 'Visa', outcome: 'Insufficient funds' },
  { number: '4000 0000 0000 0069', brand: 'Visa', outcome: 'Expired card' },
  { number: '4000 0000 0000 0127', brand: 'Visa', outcome: 'Incorrect CVC' },
];

const DECLINE_CARDS = {
  '4000000000000002': {
    code: 'card_declined',
    message: 'The card was declined by the issuing bank.',
  },
  '4000000000009995': {
    code: 'insufficient_funds',
    message: 'The card has insufficient funds for this payment.',
  },
  '4000000000000069': {
    code: 'expired_card',
    message: 'The card has expired. Use a different card.',
  },
  '4000000000000127': {
    code: 'incorrect_cvc',
    message: 'The security code is incorrect. Check the card and try again.',
  },
  '4000000000000119': {
    code: 'processing_error',
    message: 'The payment could not be processed. Please try again.',
  },
};

const UPI_FAILURE_HANDLES = new Set(['fail@upi', 'decline@upi', 'failed@upi']);

export function normaliseCardNumber(value) {
  return String(value ?? '').replace(/[\s-]/g, '');
}

export function luhnCheck(number) {
  const digits = normaliseCardNumber(number);
  if (!/^\d{13,19}$/.test(digits)) return false;

  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

export function detectCardBrand(number) {
  const digits = normaliseCardNumber(number);
  if (/^4/.test(digits)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard';
  if (/^3[47]/.test(digits)) return 'American Express';
  if (/^6(?:011|5)/.test(digits)) return 'Discover';
  if (/^35/.test(digits)) return 'JCB';
  if (/^(60|65|81|82|508)/.test(digits)) return 'RuPay';
  if (/^(30[0-5]|[368])/.test(digits)) return 'Diners Club';
  if (/^62/.test(digits)) return 'UnionPay';
  return 'Card';
}

function expiryIsPast(expiry) {
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(String(expiry ?? '').trim());
  if (!match) return true;

  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth() + 1;
  return year < currentYear || (year === currentYear && month < currentMonth);
}

function maskUpiId(upiId) {
  const [local, handle] = String(upiId).split('@');
  const visible = local.slice(0, 2);
  return `${visible}${'*'.repeat(Math.max(1, local.length - visible.length))}@${handle}`;
}

function success(reference, extra = {}) {
  return {
    status: 'succeeded',
    reference,
    failure: null,
    completedAt: new Date(),
    ...extra,
  };
}

function failure(reference, code, message) {
  return {
    status: 'failed',
    reference,
    failure: { code, message },
    completedAt: new Date(),
  };
}

function processCard({ reference, details, method }) {
  const number = normaliseCardNumber(details.cardNumber);
  const brand = detectCardBrand(number);

  if (!luhnCheck(number)) {
    return failure(reference, 'invalid_card_number', 'The card number is invalid.');
  }
  if (expiryIsPast(details.expiry)) {
    return failure(reference, 'expired_card', 'The card has expired. Use a different card.');
  }

  const decline = DECLINE_CARDS[number];
  if (decline) return failure(reference, decline.code, decline.message);

  // Debit cards must not accidentally be treated as credit in the UI. The
  // sandbox accepts the same test numbers for both, but records the choice.
  return success(reference, {
    card: {
      brand,
      last4: number.slice(-4),
      cardholderName: details.cardholderName,
      cardType: method === 'debit_card' ? 'debit' : 'credit',
    },
  });
}

function processNetBanking({ reference, details, bank }) {
  return success(reference, {
    bank: { code: bank.code, name: bank.name },
  });
}

function processUpi({ reference, details, countryCode }) {
  const upiId = String(details.upiId ?? '').trim().toLowerCase();

  if (UPI_FAILURE_HANDLES.has(upiId) || upiId.startsWith('fail')) {
    return failure(
      reference,
      'upi_declined',
      'The UPI collect request was declined. Check the UPI ID and try again.',
    );
  }

  return success(reference, {
    upi: { vpaMasked: maskUpiId(upiId), countryCode },
  });
}

/**
 * @param {object} input
 * @param {'credit_card'|'debit_card'|'net_banking'|'upi'} input.method
 * @param {number} input.amountCents
 * @param {string} input.currency
 * @param {string} input.countryCode destination country
 * @param {object} input.details validated method-specific details
 * @param {{code:string,name:string}|null} [input.bank]
 */
export function processSandboxPayment({ method, countryCode, details, bank = null }) {
  const reference = generatePaymentReference();

  if (method === 'credit_card' || method === 'debit_card') {
    return processCard({ reference, details, method });
  }
  if (method === 'net_banking') {
    return processNetBanking({ reference, details, bank });
  }
  if (method === 'upi') {
    return processUpi({ reference, details, countryCode });
  }

  return failure(reference, 'unsupported_method', 'This payment method is not supported.');
}

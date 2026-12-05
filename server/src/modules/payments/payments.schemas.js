import { z } from 'zod';

export const PAYMENT_METHODS = ['credit_card', 'debit_card', 'net_banking', 'upi'];

const cardNumber = z
  .string()
  .trim()
  .min(13, 'Enter the card number')
  .max(23, 'Card number is too long')
  .refine(
    (value) => /^\d{13,19}$/.test(value.replace(/[\s-]/g, '')),
    'Enter a valid card number (13–19 digits)',
  );

const cardholderName = z
  .string()
  .trim()
  .min(2, 'Enter the name shown on the card')
  .max(100, 'Name is too long')
  .regex(/^[\p{L}\p{M} .'-]+$/u, 'Use letters, spaces, apostrophes and hyphens only');

const expiry = z
  .string()
  .trim()
  .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Use the expiry format MM/YY');

const cvv = z
  .string()
  .trim()
  .regex(/^\d{3,4}$/, 'CVV must be 3 or 4 digits');

const cardFields = {
  cardholderName,
  cardNumber,
  expiry,
  cvv,
  saveCard: z.boolean().optional().default(false),
};

export const paymentSchema = z.discriminatedUnion('method', [
  z.object({
    method: z.literal('credit_card'),
    ...cardFields,
  }),
  z.object({
    method: z.literal('debit_card'),
    ...cardFields,
  }),
  z.object({
    method: z.literal('net_banking'),
    bankCode: z
      .string()
      .trim()
      .min(2, 'Select a bank')
      .max(40)
      .regex(/^[A-Z0-9_]+$/, 'Invalid bank code'),
  }),
  z.object({
    method: z.literal('upi'),
    upiId: z
      .string()
      .trim()
      .regex(
        /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/,
        'Enter a valid UPI ID, for example name@okhdfcbank',
      ),
  }),
]);

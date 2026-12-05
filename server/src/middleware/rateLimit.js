import rateLimit from 'express-rate-limit';
import { TooManyRequestsError } from '../utils/errors.js';

const handler = (_req, _res, next) => next(new TooManyRequestsError());

/** Broad protection for the whole API. */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler,
});

/** Tight limit for credential endpoints (brute-force protection). */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 25,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler,
});

/** Document uploads are expensive; cap them per hour. */
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler,
});

/** Payment attempts are sensitive; limit card-testing and retry abuse. */
export const paymentLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler,
});

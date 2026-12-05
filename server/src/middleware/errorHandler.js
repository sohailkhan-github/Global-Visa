import multer from 'multer';
import { isProduction } from '../config/env.js';
import { AppError, NotFoundError } from '../utils/errors.js';

/** 404 for unknown API routes (SPA fallback is registered after this). */
export function notFound(req, _res, next) {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} was not found`));
}

const PG_ERRORS = {
  23505: [409, 'A record with these details already exists.'],
  23503: [400, 'A referenced record does not exist.'],
  23514: [400, 'The submitted values violate a database constraint.'],
  '22P02': [400, 'One of the submitted identifiers has an invalid format.'],
};

/**
 * Central error handler. Produces a consistent JSON envelope:
 *   { error: { code, message, details? } }
 */
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = err.statusCode ?? 500;
  let code = err.code ?? 'INTERNAL_ERROR';
  let message = err.message ?? 'Something went wrong';
  let details = err.details;

  if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    code = err.code;
    const isFlyer = req.originalUrl?.includes('/flyer');
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? isFlyer
          ? 'That flyer is too large. Please upload a smaller image.'
          : 'That file is too large. Please upload a smaller document.'
        : 'The file upload could not be processed.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'The request body contains invalid JSON.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'The request payload is too large.';
  } else if (PG_ERRORS[err.code]) {
    [status, message] = PG_ERRORS[err.code];
    code = 'DATABASE_CONSTRAINT';
    details = undefined;
  }

  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl} (request ${req.id ?? 'n/a'})`, err);
    if (isProduction) {
      message = 'An unexpected error occurred. Please try again later.';
      details = undefined;
    }
  }

  res.status(status).json({
    error: {
      code,
      message,
      ...(details ? { details } : {}),
      ...(req.id ? { requestId: req.id } : {}),
    },
  });
}

/** Small helper used by controllers to assert ownership. */
export function assertOwnership(user, ownerId) {
  if (user.role === 'admin' || user.role === 'agent') return;
  if (user.id !== ownerId) {
    throw new AppError(403, 'You do not have access to this application.', {
      code: 'FORBIDDEN',
    });
  }
}

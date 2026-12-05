import { AppError } from './errors.js';

/** Convert a ZodError into serialisable field errors. */
export function zodDetails(error) {
  return error.issues.map((issue) => ({
    path: issue.path.join('.') || '(root)',
    message: issue.message,
    code: issue.code,
  }));
}

/** Format a Zod error as a 422 AppError. */
export function zodError(error, message = 'Validation failed') {
  return new AppError(422, message, {
    code: 'VALIDATION_ERROR',
    details: zodDetails(error),
  });
}

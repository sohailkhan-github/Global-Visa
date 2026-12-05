/**
 * Client-side mirror of the server's dynamic validation rules.
 * The API re-validates everything; this simply gives instant feedback.
 */

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function isVisible(field, values) {
  if (!field.showIf) return true;
  const other = values?.[field.showIf.field];
  if (other === undefined || other === null || other === '') return false;
  return String(other) === String(field.showIf.equals);
}

function isEmpty(value) {
  return value === undefined || value === null || value === '';
}

function validDate(value) {
  if (!DATE_REGEX.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function ageOn(dateString) {
  const birth = new Date(`${dateString}T00:00:00.000Z`);
  const today = new Date();
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const monthDiff = today.getUTCMonth() - birth.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }
  return age;
}

/** Validate a set of fields. Returns an object keyed by field key. */
export function validateFields(fields, values, countryCodes = []) {
  const errors = {};

  for (const field of fields) {
    if (!isVisible(field, values)) continue;
    const value = values[field.key];

    if (field.required) {
      if (field.type === 'checkbox' && value !== true) {
        errors[field.key] = field.patternMessage || `Please confirm: ${field.label}`;
        continue;
      }
      if (field.type !== 'checkbox' && isEmpty(value)) {
        errors[field.key] = `${field.label} is required`;
        continue;
      }
    }

    if (isEmpty(value) || field.type === 'checkbox') continue;

    switch (field.type) {
      case 'number': {
        const numeric = Number(value);
        if (Number.isNaN(numeric)) {
          errors[field.key] = `${field.label} must be a number`;
        } else if (field.min != null && numeric < field.min) {
          errors[field.key] = `${field.label} must be at least ${field.min}`;
        } else if (field.max != null && numeric > field.max) {
          errors[field.key] = `${field.label} must be at most ${field.max}`;
        }
        break;
      }
      case 'date': {
        if (!validDate(String(value))) {
          errors[field.key] = `${field.label} must be a valid date`;
          break;
        }
        if (field.minAge != null && ageOn(value) < field.minAge) {
          errors[field.key] = `${field.label} requires a minimum age of ${field.minAge}`;
        }
        if (field.maxAge != null && ageOn(value) > field.maxAge) {
          errors[field.key] = `${field.label} allows a maximum age of ${field.maxAge}`;
        }
        const minDate =
          field.minDate === 'today'
            ? new Date().toISOString().slice(0, 10)
            : field.minDate;
        const maxDate =
          field.maxDate === 'today'
            ? new Date().toISOString().slice(0, 10)
            : field.maxDate;
        if (minDate && new Date(value) < new Date(minDate)) {
          errors[field.key] = `${field.label} cannot be earlier than ${minDate}`;
        }
        if (maxDate && new Date(value) > new Date(maxDate)) {
          errors[field.key] = `${field.label} cannot be later than ${maxDate}`;
        }
        break;
      }
      case 'email':
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value))) {
          errors[field.key] = `${field.label} must be a valid email address`;
        }
        break;
      case 'country':
        if (!/^[A-Z]{2}$/.test(String(value))) {
          errors[field.key] = `${field.label} must be a 2-letter country code`;
        } else if (countryCodes.length && !countryCodes.includes(value)) {
          errors[field.key] = `${field.label} is not a recognised country`;
        }
        break;
      case 'select':
      case 'radio': {
        const allowed = new Set((field.options ?? []).map((option) => option.value));
        if (!allowed.has(value)) {
          errors[field.key] = `${field.label} has an invalid selection`;
        }
        break;
      }
      default: {
        const text = String(value);
        if (field.minLength != null && text.length < field.minLength) {
          errors[field.key] = `${field.label} must be at least ${field.minLength} characters`;
        }
        if (field.maxLength != null && text.length > field.maxLength) {
          errors[field.key] = `${field.label} must be at most ${field.maxLength} characters`;
        }
        if (field.pattern) {
          try {
            if (!new RegExp(field.pattern).test(text)) {
              errors[field.key] =
                field.patternMessage || `${field.label} has an invalid format`;
            }
          } catch {
            // A malformed admin pattern should not block the applicant.
          }
        }
      }
    }
  }

  return errors;
}

/** Extract server field errors (422 details) into the same shape. */
export function errorsFromApi(error) {
  if (!error?.details?.length) return {};
  return Object.fromEntries(
    error.details
      .filter((detail) => detail.path && detail.path !== '(root)')
      .map((detail) => [detail.path, detail.message]),
  );
}

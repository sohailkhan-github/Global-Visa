import { ConflictError } from '../utils/errors.js';

/**
 * Application workflow. Keeping transitions in one place prevents invalid
 * jumps (e.g. approved -> draft) from any controller.
 */
export const STATUS_LABELS = {
  draft: 'Draft',
  submitted: 'Pending review',
  under_review: 'Under review',
  additional_info_required: 'Additional information required',
  approved: 'Approved',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};

export const TERMINAL_STATUSES = ['approved', 'rejected', 'cancelled'];
export const EDITABLE_STATUSES = ['draft', 'additional_info_required'];

const TRANSITIONS = {
  draft: ['cancelled'],
  submitted: ['under_review', 'additional_info_required', 'rejected', 'cancelled'],
  under_review: ['approved', 'rejected', 'additional_info_required'],
  additional_info_required: ['submitted', 'under_review', 'rejected', 'cancelled'],
  approved: [],
  rejected: [],
  cancelled: [],
};

export function canTransition(from, to) {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(from, to) {
  if (!canTransition(from, to)) {
    throw new ConflictError(
      `An application cannot move from "${STATUS_LABELS[from] ?? from}" to "${
        STATUS_LABELS[to] ?? to
      }".`,
    );
  }
}

export function isEditable(status) {
  return EDITABLE_STATUSES.includes(status);
}

/** Allowed next statuses for staff, used by the admin UI. */
export function staffNextStatuses(status) {
  return TRANSITIONS[status]?.filter((next) =>
    ['under_review', 'approved', 'rejected', 'additional_info_required'].includes(next),
  ) ?? [];
}

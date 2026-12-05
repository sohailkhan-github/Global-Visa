import { query } from '../config/db.js';
import { ConflictError } from '../utils/errors.js';
import {
  STATUS_LABELS,
  canTransition as staticCanTransition,
  staffNextStatuses as staticStaffNextStatuses,
} from './statusMachine.js';

/**
 * Workflow configuration lives in the database so admins can edit labels,
 * ordering and staff transitions. If the tables are empty (e.g. an older
 * deployment) we fall back to the compiled-in state machine.
 */
export async function getWorkflowConfig() {
  const [stageResult, transitionResult] = await Promise.all([
    query(
      `SELECT status,
              label,
              description,
              sort_order   AS "sortOrder",
              is_terminal  AS "isTerminal",
              is_active    AS "isActive",
              updated_at   AS "updatedAt"
         FROM workflow_stages
        ORDER BY sort_order ASC, label ASC`,
    ),
    query(
      `SELECT from_status   AS "fromStatus",
              to_status     AS "toStatus",
              staff_allowed AS "staffAllowed"
         FROM workflow_transitions
        ORDER BY from_status ASC, to_status ASC`,
    ),
  ]);

  return { stages: stageResult.rows, transitions: transitionResult.rows };
}

/**
 * Validate a status move against the configured transitions. When no row
 * exists for the current status at all, use the compiled-in machine so a
 * partially configured workflow cannot block the application lifecycle.
 */
export async function assertWorkflowTransition(from, to) {
  const { rows } = await query(
    `SELECT 1 FROM workflow_transitions WHERE from_status = $1 AND to_status = $2`,
    [from, to],
  );
  if (rows[0]) return;

  const { rows: anyFrom } = await query(
    `SELECT 1 FROM workflow_transitions WHERE from_status = $1 LIMIT 1`,
    [from],
  );
  if (!anyFrom[0] && staticCanTransition(from, to)) return;

  const { rows: labels } = await query(
    `SELECT status, label FROM workflow_stages WHERE status = ANY($1::text[])`,
    [[from, to]],
  );
  const labelFor = (status) =>
    labels.find((row) => row.status === status)?.label ??
    STATUS_LABELS[status] ??
    status;

  throw new ConflictError(
    `An application cannot move from "${labelFor(from)}" to "${labelFor(to)}".`,
  );
}

/** Allowed staff transitions for one status, used by the review UI. */
export async function staffNextStatusesFor(status) {
  const { rows } = await query(
    `SELECT to_status AS "toStatus"
       FROM workflow_transitions
      WHERE from_status = $1 AND staff_allowed = true
      ORDER BY to_status ASC`,
    [status],
  );
  if (rows.length > 0) return rows.map((row) => row.toStatus);

  // No staff transitions configured. Fall back to the compiled-in machine only
  // when this status has no rows at all, so an admin can intentionally disable
  // every staff move without the fallback overriding that choice.
  const { rows: anyFrom } = await query(
    `SELECT 1 FROM workflow_transitions WHERE from_status = $1 LIMIT 1`,
    [status],
  );
  return anyFrom[0] ? [] : staticStaffNextStatuses(status);
}

export async function updateWorkflowStage(status, input) {
  const sets = [];
  const values = [];

  for (const [key, column] of Object.entries({
    label: 'label',
    description: 'description',
    sortOrder: 'sort_order',
    isTerminal: 'is_terminal',
    isActive: 'is_active',
  })) {
    if (input[key] !== undefined) {
      values.push(input[key]);
      sets.push(`${column} = $${values.length}`);
    }
  }

  if (!sets.length) return null;

  values.push(status);
  const { rows } = await query(
    `UPDATE workflow_stages
        SET ${sets.join(', ')}
      WHERE status = $${values.length}
      RETURNING status,
                label,
                description,
                sort_order   AS "sortOrder",
                is_terminal  AS "isTerminal",
                is_active    AS "isActive",
                updated_at   AS "updatedAt"`,
    values,
  );
  return rows[0] ?? null;
}

export async function upsertWorkflowTransition({ fromStatus, toStatus, staffAllowed }) {
  const { rows } = await query(
    `INSERT INTO workflow_transitions (from_status, to_status, staff_allowed)
     VALUES ($1, $2, $3)
     ON CONFLICT (from_status, to_status) DO UPDATE
       SET staff_allowed = EXCLUDED.staff_allowed
     RETURNING from_status   AS "fromStatus",
               to_status     AS "toStatus",
               staff_allowed AS "staffAllowed"`,
    [fromStatus, toStatus, staffAllowed ?? true],
  );
  return rows[0];
}

export async function deleteWorkflowTransition(fromStatus, toStatus) {
  const { rows } = await query(
    `DELETE FROM workflow_transitions
      WHERE from_status = $1 AND to_status = $2
      RETURNING from_status AS "fromStatus", to_status AS "toStatus"`,
    [fromStatus, toStatus],
  );
  return rows[0] ?? null;
}

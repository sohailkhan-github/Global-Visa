import { query } from '../../config/db.js';
import { ConflictError, NotFoundError } from '../../utils/errors.js';
import { hashPassword } from '../../utils/password.js';

/**
 * Granular admin permissions. Administrators always pass every check; agents
 * only get the keys explicitly enabled on their account.
 */
export const PERMISSION_CATALOG = [
  {
    group: 'Applications',
    permissions: [
      { key: 'applications.review', label: 'Review applications' },
      { key: 'applications.assign', label: 'Assign applications' },
    ],
  },
  {
    group: 'Content',
    permissions: [
      { key: 'content.edit', label: 'Create and edit content' },
      { key: 'content.approve', label: 'Approve content' },
      { key: 'content.publish', label: 'Publish and schedule content' },
      { key: 'content.translate', label: 'Manage translations' },
    ],
  },
  {
    group: 'Configuration',
    permissions: [
      { key: 'requirements.manage', label: 'Manage requirements & documents' },
      { key: 'fees.manage', label: 'Manage fees & pricing' },
      { key: 'workflow.manage', label: 'Manage workflow' },
      { key: 'settings.manage', label: 'Manage system settings' },
    ],
  },
  {
    group: 'Operations',
    permissions: [
      { key: 'users.manage', label: 'Manage users & permissions' },
      { key: 'notifications.manage', label: 'Manage notifications' },
      { key: 'reports.view', label: 'View reports & analytics' },
    ],
  },
];

const ACCOUNT_SELECT = `
  u.id,
  u.email,
  u.full_name    AS "fullName",
  u.phone,
  u.role,
  u.is_active    AS "isActive",
  u.permissions,
  u.last_login_at AS "lastLoginAt",
  u.created_at   AS "createdAt",
  (SELECT COUNT(*)::int FROM applications a WHERE a.assigned_agent_id = u.id) AS "assignedCount"
`;

export async function listAccounts({ role, status = 'all', search }) {
  const conditions = [];
  const params = [];

  if (role) {
    params.push(role);
    conditions.push(`u.role = $${params.length}`);
  }
  if (status === 'active') conditions.push('u.is_active = true');
  if (status === 'inactive') conditions.push('u.is_active = false');
  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(u.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
  }

  const { rows } = await query(
    `SELECT ${ACCOUNT_SELECT}
       FROM users u
      ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY u.role ASC, u.full_name ASC
      LIMIT 200`,
    params,
  );
  return rows;
}

export async function getAccount(id) {
  const { rows } = await query(`SELECT ${ACCOUNT_SELECT} FROM users u WHERE u.id = $1`, [id]);
  if (!rows[0]) throw new NotFoundError('Account not found.');
  return rows[0];
}

export async function createAccount(input) {
  try {
    const passwordHash = await hashPassword(input.password);
    const { rows } = await query(
      `INSERT INTO users (email, password_hash, full_name, phone, role, permissions, is_active)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, true)
       RETURNING id`,
      [
        input.email,
        passwordHash,
        input.fullName,
        input.phone || null,
        input.role,
        JSON.stringify(input.permissions ?? {}),
      ],
    );
    return getAccount(rows[0].id);
  } catch (err) {
    if (err.code === '23505') {
      throw new ConflictError('An account with this email already exists.');
    }
    throw err;
  }
}

export async function updateAccount(id, input) {
  try {
    const sets = [];
    const values = [];

    const columns = {
      fullName: 'full_name',
      phone: 'phone',
      role: 'role',
      isActive: 'is_active',
    };
    for (const [key, column] of Object.entries(columns)) {
      if (input[key] !== undefined) {
        values.push(input[key]);
        sets.push(`${column} = $${values.length}`);
      }
    }
    if (input.permissions !== undefined) {
      values.push(JSON.stringify(input.permissions));
      sets.push(`permissions = $${values.length}::jsonb`);
    }
    if (input.password) {
      values.push(await hashPassword(input.password));
      sets.push(`password_hash = $${values.length}`);
    }

    values.push(id);
    const { rows } = await query(
      `UPDATE users SET ${sets.join(', ')}
        WHERE id = $${values.length}
        RETURNING id`,
      values,
    );
    if (!rows[0]) throw new NotFoundError('Account not found.');
    return getAccount(id);
  } catch (err) {
    if (err.code === '23505') {
      throw new ConflictError('An account with this email already exists.');
    }
    throw err;
  }
}

import { env } from '../../config/env.js';
import { query, withTransaction } from '../../config/db.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
} from '../../utils/errors.js';
import { generateRefreshToken, hashToken } from '../../utils/ids.js';
import { hashPassword, verifyPassword } from '../../utils/password.js';
import { signAccessToken } from '../../utils/jwt.js';

export const REFRESH_COOKIE = 'visaflow_refresh';

const refreshCookieOptions = () => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE,
  sameSite: 'lax',
  path: '/api/auth',
  maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
});

const PUBLIC_USER_COLUMNS = `id,
  email,
  full_name AS "fullName",
  phone,
  nationality_code AS "nationalityCode",
  role,
  permissions,
  is_active AS "isActive",
  created_at AS "createdAt"`;

export function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    nationalityCode: user.nationalityCode,
    role: user.role,
    permissions: user.permissions ?? {},
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

async function assertCountryExists(code) {
  if (!code) return null;
  const { rowCount } = await query('SELECT 1 FROM countries WHERE code = $1', [code]);
  if (!rowCount) throw new BadRequestError('Please select a valid citizenship country.');
  return code;
}

async function createRefreshToken(userId, req) {
  const token = generateRefreshToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);

  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip)
     VALUES ($1, $2, $3, $4, $5)`,
    [userId, tokenHash, expiresAt, req.get('user-agent')?.slice(0, 400) ?? null, req.ip ?? null],
  );

  return token;
}

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, refreshCookieOptions());
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/api/auth',
  });
}

export async function register(input, req, res) {
  const existing = await query('SELECT 1 FROM users WHERE email = $1', [input.email]);
  if (existing.rowCount) {
    throw new ConflictError('An account with this email already exists.');
  }

  const nationalityCode = await assertCountryExists(input.nationalityCode || null);
  const passwordHash = await hashPassword(input.password);

  const { rows } = await query(
    `INSERT INTO users (email, password_hash, full_name, phone, nationality_code, role)
     VALUES ($1, $2, $3, $4, $5, 'applicant')
     RETURNING ${PUBLIC_USER_COLUMNS}`,
    [input.email, passwordHash, input.fullName, input.phone || null, nationalityCode],
  );

  const user = rows[0];
  const accessToken = signAccessToken(user);
  const refreshToken = await createRefreshToken(user.id, req);
  setRefreshCookie(res, refreshToken);

  return { user: publicUser(user), accessToken };
}

export async function login(input, req, res) {
  const { rows } = await query(
    `SELECT id, email, password_hash, full_name, phone, nationality_code, role, permissions, is_active, created_at
       FROM users WHERE email = $1`,
    [input.email],
  );

  const record = rows[0];
  // Always run a comparison to reduce user-enumeration timing differences.
  const hash = record?.password_hash ?? '$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin';
  const valid = await verifyPassword(input.password, hash);

  if (!record || !valid) {
    throw new UnauthorizedError('Incorrect email or password.');
  }
  if (!record.is_active) {
    throw new ForbiddenError('This account has been deactivated.');
  }

  await query('UPDATE users SET last_login_at = now() WHERE id = $1', [record.id]);

  const user = {
    id: record.id,
    email: record.email,
    fullName: record.full_name,
    phone: record.phone,
    nationalityCode: record.nationality_code,
    role: record.role,
    permissions: record.permissions ?? {},
    isActive: record.is_active,
    createdAt: record.created_at,
  };

  const accessToken = signAccessToken(user);
  const refreshToken = await createRefreshToken(user.id, req);
  setRefreshCookie(res, refreshToken);

  return { user: publicUser(user), accessToken };
}

/**
 * Rotate a refresh token. Re-use of an already-revoked token revokes the
 * user's entire session family (detects token theft).
 */
export async function refresh(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new UnauthorizedError('No active session.');

  const tokenHash = hashToken(token);
  const { rows } = await query(
    `SELECT rt.id, rt.user_id, rt.expires_at, rt.revoked_at,
            u.email, u.full_name, u.phone, u.nationality_code, u.role,
            u.permissions, u.is_active, u.created_at
       FROM refresh_tokens rt
       JOIN users u ON u.id = rt.user_id
      WHERE rt.token_hash = $1`,
    [tokenHash],
  );

  const record = rows[0];
  if (!record) {
    clearRefreshCookie(res);
    throw new UnauthorizedError('Session expired. Please sign in again.');
  }

  if (record.revoked_at) {
    // Token reuse — assume compromise and revoke every active session.
    await query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
      [record.user_id],
    );
    clearRefreshCookie(res);
    throw new UnauthorizedError('Session security check failed. Please sign in again.');
  }

  if (new Date(record.expires_at) <= new Date()) {
    clearRefreshCookie(res);
    throw new UnauthorizedError('Session expired. Please sign in again.');
  }

  if (!record.is_active) {
    clearRefreshCookie(res);
    throw new UnauthorizedError('This account is no longer active.');
  }

  const user = {
    id: record.user_id,
    email: record.email,
    fullName: record.full_name,
    phone: record.phone,
    nationalityCode: record.nationality_code,
    role: record.role,
    permissions: record.permissions ?? {},
    isActive: record.is_active,
    createdAt: record.created_at,
  };

  const newToken = await withTransaction(async (client) => {
    await client.query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1', [record.id]);
    const refreshToken = generateRefreshToken();
    await client.query(
      `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        user.id,
        hashToken(refreshToken),
        new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000),
        req.get('user-agent')?.slice(0, 400) ?? null,
        req.ip ?? null,
      ],
    );
    return refreshToken;
  });

  setRefreshCookie(res, newToken);
  return { user: publicUser(user), accessToken: signAccessToken(user) };
}

export async function logout(req, res) {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (token) {
    await query(
      'UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL',
      [hashToken(token)],
    );
  }
  clearRefreshCookie(res);
}

export async function updateProfile(userId, input) {
  const updates = [];
  const values = [];

  if (input.fullName !== undefined) {
    values.push(input.fullName);
    updates.push(`full_name = $${values.length}`);
  }
  if (input.phone !== undefined) {
    values.push(input.phone || null);
    updates.push(`phone = $${values.length}`);
  }
  if (input.nationalityCode !== undefined) {
    const code = await assertCountryExists(input.nationalityCode || null);
    values.push(code);
    updates.push(`nationality_code = $${values.length}`);
  }

  if (!updates.length) throw new BadRequestError('No changes supplied.');

  values.push(userId);
  const { rows } = await query(
    `UPDATE users SET ${updates.join(', ')}
      WHERE id = $${values.length}
      RETURNING ${PUBLIC_USER_COLUMNS}`,
    values,
  );

  return publicUser(rows[0]);
}

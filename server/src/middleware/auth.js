import { query } from '../config/db.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/jwt.js';

/**
 * Verify the Bearer access token and load a fresh user record.
 * Loading the user on every request ensures deactivated accounts and role
 * changes take effect immediately (instead of at token expiry).
 */
export async function authenticate(req, _res, next) {
  try {
    const header = req.get('authorization') || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedError('Sign in to continue.');
    }

    const payload = verifyAccessToken(token);
    const { rows } = await query(
      `SELECT id,
              email,
              full_name AS "fullName",
              phone,
              nationality_code AS "nationalityCode",
              role,
              permissions,
              is_active AS "isActive",
              created_at AS "createdAt"
         FROM users
        WHERE id = $1`,
      [payload.sub],
    );

    const user = rows[0];
    if (!user || !user.isActive) {
      throw new UnauthorizedError('This account is no longer active.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Require one of the supplied roles. Must run after `authenticate`. */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new UnauthorizedError());
    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenError('This action requires a different account role.'));
    }
    next();
  };
}

export const staffOnly = requireRole('agent', 'admin');
export const adminOnly = requireRole('admin');

/**
 * Granular permission check for the admin module. Administrators always pass;
 * agents need the matching boolean on their `users.permissions` object.
 */
export function requirePermission(permission) {
  return (req, _res, next) => {
    if (!req.user) return next(new UnauthorizedError());
    if (req.user.role === 'admin') return next();
    if (req.user.permissions?.[permission] === true) return next();
    return next(
      new ForbiddenError(`This action requires the "${permission}" permission.`),
    );
  };
}

export function hasPermission(user, permission) {
  return user?.role === 'admin' || user?.permissions?.[permission] === true;
}

/** Require at least one of the supplied permissions (admins always pass). */
export function requireAnyPermission(...permissions) {
  return (req, _res, next) => {
    if (!req.user) return next(new UnauthorizedError());
    if (req.user.role === 'admin') return next();
    if (permissions.some((permission) => req.user.permissions?.[permission] === true)) {
      return next();
    }
    return next(
      new ForbiddenError(
        `This action requires one of the following permissions: ${permissions.join(', ')}.`,
      ),
    );
  };
}

export function isStaff(user) {
  return user?.role === 'agent' || user?.role === 'admin';
}

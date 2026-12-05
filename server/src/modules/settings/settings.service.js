import { query } from '../../config/db.js';
import { NotFoundError } from '../../utils/errors.js';

const DEFAULT_SETTINGS = {
  general: {
    siteName: 'VisaFlow',
    supportEmail: 'visa@bookingnavigation.com',
    defaultLocale: 'en',
    enabledLocales: ['en', 'fr', 'es', 'ar'],
    maintenanceMode: false,
  },
  content: { requireApproval: true },
  notifications: { statusChanges: true, dailyDigest: false },
  security: { sessionHours: 12, maxLoginAttempts: 10 },
  fees: { serviceFeeCents: 0, currency: 'USD' },
};

export async function getSettings() {
  const { rows } = await query(
    `SELECT key, value, updated_at AS "updatedAt"
       FROM app_settings
      ORDER BY key`,
  );
  const settings = { ...DEFAULT_SETTINGS };
  const updatedAt = {};
  for (const row of rows) {
    settings[row.key] = { ...(DEFAULT_SETTINGS[row.key] ?? {}), ...row.value };
    updatedAt[row.key] = row.updatedAt;
  }
  return { settings, updatedAt };
}

export async function updateSettings(key, value, userId) {
  const { rows } = await query(
    `INSERT INTO app_settings (key, value, updated_by)
     VALUES ($1, $2::jsonb, $3)
     ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value,
           updated_by = EXCLUDED.updated_by
     RETURNING key, value, updated_at AS "updatedAt"`,
    [key, JSON.stringify(value), userId],
  );
  if (!rows[0]) throw new NotFoundError('Settings group not found.');
  return { key: rows[0].key, value: rows[0].value, updatedAt: rows[0].updatedAt };
}

import 'dotenv/config';
import { z } from 'zod';

/**
 * Environment configuration.
 * Fails fast at boot when a production deployment is misconfigured.
 */
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .default('postgresql://visaflow:visaflow_dev@localhost:5432/visaflow'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-only-change-me-8f4c2b91d7a6e5f0'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().int().positive().max(50).default(10),
  MAX_FLYER_MB: z.coerce.number().int().positive().max(50).default(5),
  APP_BASE_URL: z.string().url().default('http://localhost:5173'),

  // --- Transactional email -------------------------------------------------
  EMAIL_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  EMAIL_TRANSPORT: z.enum(['log', 'smtp']).default('log'),
  EMAIL_FROM: z.string().default('VisaFlow <visa@bookingnavigation.com>'),
  EMAIL_ROUTING_ADDRESS: z.string().email().default('visa@bookingnavigation.com'),
  EMAIL_REPLY_TO: z.string().email().optional(),
  // Extra internal recipients (sub-users without a VisaFlow account).
  NOTIFICATION_INTERNAL_EMAILS: z.string().default(''),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
});

const parsed = schema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.issues);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const allowedOrigins = env.CLIENT_ORIGIN.split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Production guardrails: refuse to boot with development secrets.
if (isProduction) {
  const weakSecrets = new Set([
    'dev-only-change-me-8f4c2b91d7a6e5f0',
    'change-me',
    'secret',
  ]);
  if (weakSecrets.has(env.JWT_ACCESS_SECRET) || env.JWT_ACCESS_SECRET.length < 32) {
    console.error('FATAL: JWT_ACCESS_SECRET must be a strong random value in production.');
    process.exit(1);
  }

  if (env.EMAIL_ENABLED && env.EMAIL_TRANSPORT === 'smtp' && !env.SMTP_HOST) {
    console.error('FATAL: SMTP_HOST is required when EMAIL_TRANSPORT=smtp.');
    process.exit(1);
  }
  if (env.EMAIL_ENABLED && env.EMAIL_TRANSPORT === 'log') {
    console.warn(
      '[email] EMAIL_TRANSPORT=log in production — notification emails will only be logged, not delivered.',
    );
  }
}

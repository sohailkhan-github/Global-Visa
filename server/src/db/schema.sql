-- ===========================================================================
--  VisaFlow — PostgreSQL schema
--  Run with: npm run db:migrate  (or psql -f src/db/schema.sql)
--
--  Design notes
--  ------------
--  * visa_policies.requirements_json is the single source of truth for the
--    dynamic application form (sections -> fields) and document checklist.
--  * Fee / processing time are first-class columns so they can be indexed,
--    sorted and aggregated without unpacking JSON.
--  * Eligibility is configuration-driven via eligibility_rules JSONB, so a
--    country can mark nationalities as eligible, ETA-only or ineligible.
--  * Every statement is idempotent, making this file safe to re-run.
-- ===========================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- ---------------------------------------------------------------------------
-- Enumerated types
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  CREATE TYPE user_role AS ENUM ('applicant', 'agent', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE application_status AS ENUM (
    'draft',
    'submitted',
    'under_review',
    'additional_info_required',
    'approved',
    'rejected',
    'cancelled'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE document_status AS ENUM ('pending', 'verified', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE payment_status AS ENUM ('unpaid', 'paid', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE payment_method AS ENUM ('credit_card', 'debit_card', 'net_banking', 'upi');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE payment_record_status AS ENUM ('initiated', 'succeeded', 'failed', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ---------------------------------------------------------------------------
-- Shared updated_at trigger
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- countries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS countries (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        char(2) NOT NULL UNIQUE CHECK (code = upper(code)),
  name        text NOT NULL,
  region      text,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_countries_name ON countries (lower(name));
CREATE INDEX IF NOT EXISTS idx_countries_active ON countries (is_active) WHERE is_active;

DROP TRIGGER IF EXISTS trg_countries_updated_at ON countries;
CREATE TRIGGER trg_countries_updated_at
  BEFORE UPDATE ON countries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- users
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email             citext NOT NULL UNIQUE,
  password_hash     text NOT NULL,
  full_name         text NOT NULL,
  phone             text,
  nationality_code  char(2) REFERENCES countries(code) ON DELETE SET NULL,
  role              user_role NOT NULL DEFAULT 'applicant',
  is_active         boolean NOT NULL DEFAULT true,
  last_login_at     timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
CREATE INDEX IF NOT EXISTS idx_users_nationality ON users (nationality_code);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- visa_policies
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS visa_policies (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id                uuid NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  visa_type                 text NOT NULL,
  name                      text NOT NULL,
  summary                   text,
  description               text,
  processing_time_min_days  integer NOT NULL DEFAULT 1 CHECK (processing_time_min_days >= 0),
  processing_time_max_days  integer NOT NULL DEFAULT 1 CHECK (processing_time_max_days >= processing_time_min_days),
  base_fee_cents            integer NOT NULL DEFAULT 0 CHECK (base_fee_cents >= 0),
  service_fee_cents         integer NOT NULL DEFAULT 0 CHECK (service_fee_cents >= 0),
  currency                  char(3) NOT NULL DEFAULT 'USD' CHECK (currency = upper(currency)),
  validity_days             integer CHECK (validity_days > 0),
  max_stay_days             integer CHECK (max_stay_days > 0),
  entry_type                text NOT NULL DEFAULT 'single' CHECK (entry_type IN ('single', 'multiple')),
  requirements_json         jsonb NOT NULL DEFAULT '{}'::jsonb,
  eligibility_rules         jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active                 boolean NOT NULL DEFAULT true,
  version                   integer NOT NULL DEFAULT 1,
  created_by                uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT visa_policies_country_type_key UNIQUE (country_id, visa_type),
  CONSTRAINT visa_policies_requirements_object CHECK (jsonb_typeof(requirements_json) = 'object'),
  CONSTRAINT visa_policies_eligibility_object CHECK (jsonb_typeof(eligibility_rules) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_policies_country_active
  ON visa_policies (country_id, is_active) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_policies_type ON visa_policies (visa_type);
CREATE INDEX IF NOT EXISTS idx_policies_requirements_gin ON visa_policies USING gin (requirements_json);

-- Marketing flyer attached to each visa route. Files live in the upload
-- directory; only metadata is stored here.
ALTER TABLE visa_policies
  ADD COLUMN IF NOT EXISTS flyer_storage_path  text,
  ADD COLUMN IF NOT EXISTS flyer_original_name text,
  ADD COLUMN IF NOT EXISTS flyer_mime_type     text,
  ADD COLUMN IF NOT EXISTS flyer_size_bytes    integer,
  ADD COLUMN IF NOT EXISTS flyer_uploaded_at   timestamptz;

DROP TRIGGER IF EXISTS trg_policies_updated_at ON visa_policies;
CREATE TRIGGER trg_policies_updated_at
  BEFORE UPDATE ON visa_policies
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- applications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS applications (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference               text NOT NULL UNIQUE,
  user_id                 uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  policy_id               uuid NOT NULL REFERENCES visa_policies(id) ON DELETE RESTRICT,
  status                  application_status NOT NULL DEFAULT 'draft',
  submitted_data_json     jsonb NOT NULL DEFAULT '{}'::jsonb,
  fee_cents               integer NOT NULL DEFAULT 0 CHECK (fee_cents >= 0),
  currency                char(3) NOT NULL DEFAULT 'USD',
  payment_status          payment_status NOT NULL DEFAULT 'unpaid',
  payment_reference       text,
  paid_at                 timestamptz,
  assigned_agent_id       uuid REFERENCES users(id) ON DELETE SET NULL,
  decision_note           text,
  submitted_at            timestamptz,
  decided_at              timestamptz,
  last_status_changed_at  timestamptz NOT NULL DEFAULT now(),
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT applications_data_object CHECK (jsonb_typeof(submitted_data_json) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_applications_user_created
  ON applications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_applications_status ON applications (status);
CREATE INDEX IF NOT EXISTS idx_applications_policy ON applications (policy_id);
CREATE INDEX IF NOT EXISTS idx_applications_agent ON applications (assigned_agent_id);
CREATE INDEX IF NOT EXISTS idx_applications_submitted
  ON applications (submitted_at DESC) WHERE submitted_at IS NOT NULL;

DROP TRIGGER IF EXISTS trg_applications_updated_at ON applications;
CREATE TRIGGER trg_applications_updated_at
  BEFORE UPDATE ON applications
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- documents (one file per policy document slot)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS documents (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id   uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  slot_key         text NOT NULL,
  document_type    text NOT NULL,
  original_name    text NOT NULL,
  storage_path     text NOT NULL,
  mime_type        text NOT NULL,
  size_bytes       bigint NOT NULL CHECK (size_bytes > 0),
  status           document_status NOT NULL DEFAULT 'pending',
  rejection_reason text,
  uploaded_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  verified_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  verified_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT documents_application_slot_key UNIQUE (application_id, slot_key)
);

CREATE INDEX IF NOT EXISTS idx_documents_application ON documents (application_id);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents (status);

DROP TRIGGER IF EXISTS trg_documents_updated_at ON documents;
CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- payments (gateway audit trail; never stores full card numbers or CVV)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payments (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id    uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  user_id           uuid REFERENCES users(id) ON DELETE SET NULL,
  method            payment_method NOT NULL,
  status            payment_record_status NOT NULL DEFAULT 'initiated',
  amount_cents      integer NOT NULL CHECK (amount_cents >= 0),
  currency          char(3) NOT NULL,
  gateway           text NOT NULL DEFAULT 'sandbox',
  gateway_reference text NOT NULL UNIQUE,
  bank_code         text,
  bank_name         text,
  card_brand        text,
  card_last4        char(4),
  cardholder_name   text,
  upi_vpa_masked    text,
  failure_code      text,
  failure_message   text,
  metadata          jsonb NOT NULL DEFAULT '{}'::jsonb,
  completed_at      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payments_metadata_object CHECK (jsonb_typeof(metadata) = 'object'),
  CONSTRAINT payments_card_last4_digits
    CHECK (card_last4 IS NULL OR card_last4 ~ '^[0-9]{4}$')
);

CREATE INDEX IF NOT EXISTS idx_payments_application
  ON payments (application_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments (status);

-- One successful payment per application. This is the database-level guard
-- against duplicate captures if two checkout requests race each other.
CREATE UNIQUE INDEX IF NOT EXISTS idx_payments_one_success_per_application
  ON payments (application_id) WHERE status = 'succeeded';

DROP TRIGGER IF EXISTS trg_payments_updated_at ON payments;
CREATE TRIGGER trg_payments_updated_at
  BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- application_status_history (audit trail + applicant timeline)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS application_status_history (
  id              bigserial PRIMARY KEY,
  application_id  uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  from_status     application_status,
  to_status       application_status NOT NULL,
  changed_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  note            text,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_status_history_application
  ON application_status_history (application_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- email_notifications (outbox + delivery audit for status-change emails)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS email_notifications (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id      uuid NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  history_id          bigint REFERENCES application_status_history(id) ON DELETE CASCADE,
  event               text NOT NULL DEFAULT 'status_changed',
  from_status         application_status,
  to_status           application_status NOT NULL,
  audience            text NOT NULL
                        CHECK (audience IN ('customer', 'admin', 'internal', 'routing')),
  recipient_email     citext NOT NULL,
  recipient_name      text,
  subject             text NOT NULL,
  status              text NOT NULL DEFAULT 'queued'
                        CHECK (status IN ('queued', 'sent', 'failed', 'skipped')),
  provider            text NOT NULL DEFAULT 'log',
  provider_message_id text,
  error               text,
  attempts            integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  metadata            jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at          timestamptz NOT NULL DEFAULT now(),
  sent_at             timestamptz,
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_notifications_metadata_object
    CHECK (jsonb_typeof(metadata) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_email_notifications_application
  ON email_notifications (application_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_notifications_status
  ON email_notifications (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_notifications_recipient
  ON email_notifications (recipient_email, created_at DESC);

-- Idempotency: one notification per recipient per status-history event. A
-- retried request therefore cannot send the same email twice.
CREATE UNIQUE INDEX IF NOT EXISTS idx_email_notifications_history_recipient
  ON email_notifications (history_id, recipient_email)
  WHERE history_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_email_notifications_updated_at ON email_notifications;
CREATE TRIGGER trg_email_notifications_updated_at
  BEFORE UPDATE ON email_notifications
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------------------
-- refresh_tokens (rotating, hashed refresh tokens for secure sessions)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS refresh_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  char(64) NOT NULL UNIQUE,
  user_agent  text,
  ip          inet,
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expiry ON refresh_tokens (expires_at);

-- ---------------------------------------------------------------------------
-- Admin module: per-user granular permissions
-- ---------------------------------------------------------------------------
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS permissions jsonb NOT NULL DEFAULT '{}'::jsonb;

-- ---------------------------------------------------------------------------
-- app_settings (key/value configuration managed from System Settings)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_settings (
  key         text PRIMARY KEY,
  value       jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT app_settings_value_object CHECK (jsonb_typeof(value) = 'object')
);

DROP TRIGGER IF EXISTS trg_app_settings_updated_at ON app_settings;
CREATE TRIGGER trg_app_settings_updated_at
  BEFORE UPDATE ON app_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO app_settings (key, value) VALUES
  ('general', '{
     "siteName": "VisaFlow",
     "supportEmail": "visa@bookingnavigation.com",
     "defaultLocale": "en",
     "enabledLocales": ["en", "fr", "es", "ar"],
     "maintenanceMode": false
   }'::jsonb),
  ('content', '{"requireApproval": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- workflow_stages / workflow_transitions (admin Workflow Builder)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS workflow_stages (
  status      text PRIMARY KEY,
  label       text NOT NULL,
  description text,
  sort_order  integer NOT NULL,
  is_terminal boolean NOT NULL DEFAULT false,
  is_active   boolean NOT NULL DEFAULT true,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_workflow_stages_updated_at ON workflow_stages;
CREATE TRIGGER trg_workflow_stages_updated_at
  BEFORE UPDATE ON workflow_stages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO workflow_stages (status, label, description, sort_order, is_terminal) VALUES
  ('draft', 'Draft', 'Applicant is still completing the form.', 1, false),
  ('submitted', 'Pending review', 'Submitted and waiting to be picked up.', 2, false),
  ('under_review', 'Under review', 'A visa officer is reviewing the application.', 3, false),
  ('additional_info_required', 'Information required', 'Applicant must supply more information.', 4, false),
  ('approved', 'Approved', 'Visa approved; terminal state.', 5, true),
  ('rejected', 'Rejected', 'Visa refused; terminal state.', 6, true),
  ('cancelled', 'Cancelled', 'Application withdrawn; terminal state.', 7, true)
ON CONFLICT (status) DO NOTHING;

CREATE TABLE IF NOT EXISTS workflow_transitions (
  from_status   text NOT NULL REFERENCES workflow_stages(status) ON DELETE CASCADE,
  to_status     text NOT NULL REFERENCES workflow_stages(status) ON DELETE CASCADE,
  staff_allowed boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (from_status, to_status)
);

INSERT INTO workflow_transitions (from_status, to_status, staff_allowed) VALUES
  ('draft', 'cancelled', false),
  ('submitted', 'under_review', true),
  ('submitted', 'additional_info_required', true),
  ('submitted', 'rejected', true),
  ('submitted', 'cancelled', false),
  ('under_review', 'approved', true),
  ('under_review', 'rejected', true),
  ('under_review', 'additional_info_required', true),
  ('additional_info_required', 'submitted', false),
  ('additional_info_required', 'under_review', true),
  ('additional_info_required', 'rejected', true),
  ('additional_info_required', 'cancelled', false)
ON CONFLICT (from_status, to_status) DO NOTHING;

-- ---------------------------------------------------------------------------
-- content_entries / content_versions (CMS + translation + publishing)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS content_entries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            text NOT NULL CHECK (slug ~ '^[a-z0-9][a-z0-9-]{0,80}$'),
  title           text NOT NULL,
  content_type    text NOT NULL DEFAULT 'page'
                    CHECK (content_type IN ('page', 'banner', 'faq', 'notice')),
  locale          text NOT NULL DEFAULT 'en'
                    CHECK (locale ~ '^[a-z]{2}(-[A-Za-z]{2})?$'),
  country_code    char(2) REFERENCES countries(code) ON DELETE CASCADE,
  status          text NOT NULL DEFAULT 'draft'
                    CHECK (status IN ('draft', 'in_review', 'approved', 'scheduled', 'published', 'archived')),
  summary         text,
  body            text NOT NULL DEFAULT '',
  seo_title       text,
  seo_description text,
  scheduled_for   timestamptz,
  published_at    timestamptz,
  created_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  updated_by      uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- NULL country_code means "global"; the expression index keeps one entry per
-- slug + locale + scope while still allowing a country-specific override.
CREATE UNIQUE INDEX IF NOT EXISTS idx_content_entries_unique
  ON content_entries (slug, locale, COALESCE(country_code::text, '*'));
CREATE INDEX IF NOT EXISTS idx_content_entries_status
  ON content_entries (status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_content_entries_slug
  ON content_entries (slug, locale);

DROP TRIGGER IF EXISTS trg_content_entries_updated_at ON content_entries;
CREATE TRIGGER trg_content_entries_updated_at
  BEFORE UPDATE ON content_entries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS content_versions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id    uuid NOT NULL REFERENCES content_entries(id) ON DELETE CASCADE,
  version     integer NOT NULL,
  status      text NOT NULL,
  snapshot    jsonb NOT NULL,
  note        text,
  created_by  uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (entry_id, version),
  CONSTRAINT content_versions_snapshot_object CHECK (jsonb_typeof(snapshot) = 'object')
);

CREATE INDEX IF NOT EXISTS idx_content_versions_entry
  ON content_versions (entry_id, version DESC);

COMMIT;

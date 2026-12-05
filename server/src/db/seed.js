import fs from 'node:fs/promises';
import path from 'node:path';
import { pool, query, withTransaction } from '../config/db.js';
import { hashPassword } from '../utils/password.js';
import { ensureUploadDir, uploadRoot } from '../utils/files.js';
import { requirementsSchema, validateSubmissionData } from '../services/policyEngine.js';
import { COUNTRIES, DEMO_APPLICATIONS, DEMO_USERS, POLICIES } from './seedData.js';

// A valid 1x1 transparent PNG used for demo documents.
const DEMO_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2ZQAAAABJRU5ErkJggg==',
  'base64',
);

async function seedCountries() {
  for (const [code, name, region] of COUNTRIES) {
    await query(
      `INSERT INTO countries (code, name, region, is_active)
       VALUES ($1, $2, $3, true)
       ON CONFLICT (code) DO UPDATE
         SET name = EXCLUDED.name, region = EXCLUDED.region`,
      [code, name, region],
    );
  }
  console.log(`[seed] ${COUNTRIES.length} countries ready.`);
}

async function seedUsers() {
  const ids = new Map();

  for (const demo of DEMO_USERS) {
    const passwordHash = await hashPassword(demo.password);
    const { rows } = await query(
      `INSERT INTO users (email, password_hash, full_name, nationality_code, role, is_active)
       VALUES ($1, $2, $3, $4, $5, true)
       ON CONFLICT (email) DO UPDATE
         SET password_hash = EXCLUDED.password_hash,
             full_name = EXCLUDED.full_name,
             nationality_code = EXCLUDED.nationality_code,
             role = EXCLUDED.role,
             is_active = true
       RETURNING id`,
      [demo.email, passwordHash, demo.fullName, demo.nationalityCode, demo.role],
    );
    ids.set(demo.email, rows[0].id);
  }

  console.log(`[seed] ${DEMO_USERS.length} demo accounts ready.`);
  return ids;
}

async function seedPolicies(adminId) {
  for (const policy of POLICIES) {
    // Fail loudly if a policy violates the JSON contract.
    const requirements = requirementsSchema.parse(policy.requirements);
    const eligibility = policy.eligibility ?? {
      default: 'eligible',
      excluded: [],
      eta: [],
    };

    await query(
      `INSERT INTO visa_policies (
         country_id, visa_type, name, summary, description,
         processing_time_min_days, processing_time_max_days,
         base_fee_cents, service_fee_cents, currency,
         validity_days, max_stay_days, entry_type,
         requirements_json, eligibility_rules, is_active, created_by
       )
       SELECT c.id, $2, $3, $4, $5,
              $6, $7, $8, $9, $10,
              $11, $12, $13,
              $14::jsonb, $15::jsonb, true, $16
         FROM countries c
        WHERE c.code = $1
       ON CONFLICT (country_id, visa_type) DO UPDATE
         SET name = EXCLUDED.name,
             summary = EXCLUDED.summary,
             description = EXCLUDED.description,
             processing_time_min_days = EXCLUDED.processing_time_min_days,
             processing_time_max_days = EXCLUDED.processing_time_max_days,
             base_fee_cents = EXCLUDED.base_fee_cents,
             service_fee_cents = EXCLUDED.service_fee_cents,
             currency = EXCLUDED.currency,
             validity_days = EXCLUDED.validity_days,
             max_stay_days = EXCLUDED.max_stay_days,
             entry_type = EXCLUDED.entry_type,
             requirements_json = EXCLUDED.requirements_json,
             eligibility_rules = EXCLUDED.eligibility_rules,
             is_active = true,
             version = visa_policies.version + 1`,
      [
        policy.countryCode,
        policy.visaType,
        policy.name,
        policy.summary,
        policy.description,
        policy.processingTimeMinDays,
        policy.processingTimeMaxDays,
        policy.baseFeeCents,
        policy.serviceFeeCents,
        policy.currency,
        policy.validityDays ?? null,
        policy.maxStayDays ?? null,
        policy.entryType,
        JSON.stringify(requirements),
        JSON.stringify(eligibility),
        adminId,
      ],
    );
  }

  console.log(`[seed] ${POLICIES.length} visa policies ready.`);
}

async function seedApplications(userIds) {
  const countryCodes = COUNTRIES.map(([code]) => code);

  for (const demo of DEMO_APPLICATIONS) {
    const existing = await query('SELECT id FROM applications WHERE reference = $1', [
      demo.reference,
    ]);
    if (existing.rowCount) {
      console.log(`[seed] ${demo.reference} already exists — skipped.`);
      continue;
    }

    const userResult = await query('SELECT id FROM users WHERE email = $1', [
      demo.userEmail,
    ]);
    const policyResult = await query(
      `SELECT p.id,
              p.requirements_json AS requirements,
              (p.base_fee_cents + p.service_fee_cents) AS "feeCents",
              p.currency
         FROM visa_policies p
         JOIN countries c ON c.id = p.country_id
        WHERE c.code = $1 AND p.visa_type = $2`,
      [demo.countryCode, demo.visaType],
    );
    const agentResult = demo.assignedAgentEmail
      ? await query('SELECT id FROM users WHERE email = $1', [demo.assignedAgentEmail])
      : { rows: [] };

    const userId = userResult.rows[0]?.id;
    const policy = policyResult.rows[0];
    const agentId = agentResult.rows[0]?.id ?? null;

    if (!userId || !policy) {
      console.warn(`[seed] Missing user/policy for ${demo.reference} — skipped.`);
      continue;
    }

    // Validate realistic demo data against the same engine used by the API.
    if (demo.status !== 'draft') {
      validateSubmissionData({ requirementsJson: policy.requirements }, demo.data, {
        countryCodes,
      });
    }

    const requirements = requirementsSchema.parse(policy.requirements);
    const createdAt = new Date(Date.now() - demo.createdDaysAgo * 86_400_000);
    const submittedAt =
      demo.submittedDaysAgo != null
        ? new Date(Date.now() - demo.submittedDaysAgo * 86_400_000)
        : null;
    const decidedAt =
      demo.decidedDaysAgo != null
        ? new Date(Date.now() - demo.decidedDaysAgo * 86_400_000)
        : null;
    const lastHistory = demo.history[demo.history.length - 1];
    const lastChangedAt = new Date(Date.now() - lastHistory.daysAgo * 86_400_000);
    const paymentReference =
      demo.paymentStatus === 'paid' ? `PAY-${demo.reference.slice(-6)}` : null;

    const applicationId = await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO applications (
           reference, user_id, policy_id, status, submitted_data_json,
           fee_cents, currency, payment_status, payment_reference, paid_at,
           assigned_agent_id, decision_note, submitted_at, decided_at,
           last_status_changed_at, created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5::jsonb,
           $6, $7, $8, $9, $10,
           $11, $12, $13, $14,
           $15, $16, $16
         ) RETURNING id`,
        [
          demo.reference,
          userId,
          policy.id,
          demo.status,
          JSON.stringify(demo.data),
          policy.feeCents,
          policy.currency,
          demo.paymentStatus,
          paymentReference,
          demo.paymentStatus === 'paid' ? createdAt : null,
          agentId,
          demo.decisionNote ?? null,
          submittedAt,
          decidedAt,
          lastChangedAt,
          createdAt,
        ],
      );
      const id = rows[0].id;

      let previousStatus = null;
      for (const entry of demo.history) {
        const changedBy = userIds.get(entry.byEmail) ?? null;
        await client.query(
          `INSERT INTO application_status_history
             (application_id, from_status, to_status, changed_by, note, created_at)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            id,
            previousStatus,
            entry.to,
            changedBy,
            entry.note,
            new Date(Date.now() - entry.daysAgo * 86_400_000),
          ],
        );
        previousStatus = entry.to;
      }

      if (demo.paymentStatus === 'paid' && demo.payment) {
        const payment = demo.payment;
        await client.query(
          `INSERT INTO payments (
             application_id, user_id, method, status, amount_cents, currency,
             gateway, gateway_reference, bank_code, bank_name, card_brand, card_last4,
             cardholder_name, upi_vpa_masked, metadata, completed_at, created_at, updated_at
           ) VALUES (
             $1, $2, $3, 'succeeded', $4, $5,
             'sandbox', $6, $7, $8, $9, $10,
             $11, $12, $13::jsonb, $14, $14, $14
           )`,
          [
            id,
            userId,
            payment.method,
            policy.feeCents,
            policy.currency,
            paymentReference,
            payment.bankCode ?? null,
            payment.bankName ?? null,
            payment.cardBrand ?? null,
            payment.cardLast4 ?? null,
            payment.cardholderName ?? null,
            payment.upiVpaMasked ?? null,
            JSON.stringify({ seeded: true }),
            createdAt,
          ],
        );
      }

      return id;
    });

    // Attach realistic placeholder documents (tiny valid PNG files).
    for (const [index, document] of demo.documents.entries()) {
      const slot = requirements.documents.find((item) => item.key === document.slotKey);
      if (!slot) {
        console.warn(
          `[seed] Unknown document slot "${document.slotKey}" for ${demo.reference}.`,
        );
        continue;
      }

      const filename = `demo-${demo.reference}-${document.slotKey}.png`;
      await fs.writeFile(path.join(uploadRoot, filename), DEMO_PNG);
      const uploadedAt = new Date(
        (submittedAt ?? createdAt).getTime() + index * 60_000,
      );

      await query(
        `INSERT INTO documents (
           application_id, slot_key, document_type, original_name,
           storage_path, mime_type, size_bytes, status, rejection_reason,
           uploaded_by, verified_by, verified_at, created_at, updated_at
         ) VALUES ($1, $2, $3, $4, $5, 'image/png', $6, $7, $8, $9, $10, $11, $12, $12)`,
        [
          applicationId,
          slot.key,
          slot.label,
          `${slot.key.replaceAll('_', '-')}.png`,
          filename,
          DEMO_PNG.length,
          document.status,
          document.reason ?? null,
          userId,
          document.status === 'verified' ? agentId : null,
          document.status === 'verified' ? uploadedAt : null,
          uploadedAt,
        ],
      );
    }

    console.log(`[seed] Demo application ${demo.reference} (${demo.status}) created.`);
  }
}

/**
 * Add a payment audit record for demo applications that were paid before the
 * payments table existed. Safe to run repeatedly.
 */
async function backfillDemoPayments() {
  const { rows } = await query(
    `SELECT a.id,
            a.reference,
            a.user_id           AS "userId",
            a.fee_cents         AS "feeCents",
            a.currency,
            a.payment_reference AS "paymentReference",
            a.paid_at           AS "paidAt"
       FROM applications a
       LEFT JOIN payments p ON p.application_id = a.id
      WHERE a.payment_status = 'paid'
        AND a.payment_reference IS DISTINCT FROM 'NO-FEE'
        AND p.id IS NULL`,
  );

  for (const row of rows) {
    const demo = DEMO_APPLICATIONS.find((item) => item.reference === row.reference);
    const payment = demo?.payment ?? {
      method: 'credit_card',
      cardBrand: 'Visa',
      cardLast4: '4242',
      cardholderName: demo?.data?.fullName ?? 'Demo applicant',
    };
    const reference =
      row.paymentReference ?? `PAY-${row.reference.slice(-6)}`;

    await query(
      `INSERT INTO payments (
         application_id, user_id, method, status, amount_cents, currency,
         gateway, gateway_reference, bank_code, bank_name, card_brand, card_last4,
         cardholder_name, upi_vpa_masked, metadata, completed_at, created_at, updated_at
       ) VALUES (
         $1, $2, $3, 'succeeded', $4, $5,
         'sandbox', $6, $7, $8, $9, $10,
         $11, $12, $13::jsonb, $14, $14, $14
       )`,
      [
        row.id,
        row.userId,
        payment.method,
        row.feeCents,
        row.currency,
        reference,
        payment.bankCode ?? null,
        payment.bankName ?? null,
        payment.cardBrand ?? null,
        payment.cardLast4 ?? null,
        payment.cardholderName ?? null,
        payment.upiVpaMasked ?? null,
        JSON.stringify({ seeded: true, backfilled: true }),
        row.paidAt ?? new Date(),
      ],
    );
  }

  if (rows.length) {
    console.log(`[seed] Backfilled ${rows.length} demo payment record(s).`);
  }
}

/* --------------------------------------------------------------------------
 * CMS demo content
 * ------------------------------------------------------------------------ */
const CONTENT_SEED = [
  {
    slug: 'about-us',
    title: 'About VisaFlow',
    contentType: 'page',
    locale: 'en',
    countryCode: null,
    status: 'published',
    summary: 'A single place to discover visa requirements, apply and track decisions.',
    seoTitle: 'About VisaFlow',
    seoDescription: 'Learn how VisaFlow simplifies visa discovery, applications and review.',
    body: `VisaFlow brings visa discovery, policy-driven applications and status tracking into one workspace.

Every destination page is powered by a published visa policy, so requirements, fees and processing times stay accurate.

Our review team keeps applicants informed at every stage, from submission through to the final decision.`,
  },
  {
    slug: 'about-us',
    title: 'À propos de VisaFlow',
    contentType: 'page',
    locale: 'fr',
    countryCode: null,
    status: 'published',
    summary: 'Un seul endroit pour découvrir les exigences de visa, postuler et suivre les décisions.',
    seoTitle: 'À propos de VisaFlow',
    seoDescription: 'Découvrez comment VisaFlow simplifie la découverte, la demande et le suivi des visas.',
    body: `VisaFlow réunit la découverte des visas, les demandes pilotées par les politiques et le suivi des statuts dans un seul espace de travail.

Chaque page de destination est alimentée par une politique de visa publiée, afin que les exigences, les frais et les délais restent exacts.

Notre équipe de révision tient les demandeurs informés à chaque étape, de la soumission à la décision finale.`,
  },
  {
    slug: 'travel-guide',
    title: 'Travel guide',
    contentType: 'page',
    locale: 'en',
    countryCode: null,
    status: 'published',
    summary: 'Practical preparation tips that apply to every destination.',
    seoTitle: 'Travel guide',
    seoDescription: 'Prepare your documents, insurance and itinerary before you apply.',
    body: `Before you apply, confirm that your passport is valid for at least six months beyond your intended stay.

Keep digital copies of your itinerary, accommodation and travel insurance ready to upload.

Check the destination-specific guide for local entry rules and document requirements.`,
  },
  {
    slug: 'travel-guide',
    title: 'India travel guide',
    contentType: 'page',
    locale: 'en',
    countryCode: 'IN',
    status: 'published',
    summary: 'Country-specific notes for travellers applying for an Indian visa.',
    seoTitle: 'India travel guide',
    seoDescription: 'Entry notes, document tips and processing guidance for Indian visa applicants.',
    body: `Indian visa applications require a recent passport-style photograph and a clear scan of your passport bio page.

Most tourist applications are reviewed within the published processing window. Apply well ahead of your travel dates.

Carry a printed copy of your approved visa and your return itinerary when you travel.`,
  },
  {
    slug: 'faq',
    title: 'Frequently asked questions',
    contentType: 'faq',
    locale: 'en',
    countryCode: null,
    status: 'published',
    summary: 'Answers to the questions applicants ask most often.',
    seoTitle: 'Visa application FAQ',
    seoDescription: 'Common questions about applications, documents, payments and decisions.',
    body: `How long does a decision take?
Processing times are shown on each visa page and start once your application is submitted with all required documents.

Can I edit my application after submitting?
You can update your application when the status is draft or additional information required.

How will I hear about the decision?
Every status change triggers an email to the address on your account.`,
  },
  {
    slug: 'terms-and-conditions',
    title: 'Terms and conditions',
    contentType: 'page',
    locale: 'en',
    countryCode: null,
    status: 'draft',
    summary: 'Draft terms awaiting legal review.',
    seoTitle: 'Terms and conditions',
    seoDescription: 'The terms that govern use of the VisaFlow portal.',
    body: `These terms are being prepared for review. They will describe the service, payments, refunds and acceptable use.`,
  },
  {
    slug: 'winter-escape',
    title: 'Winter escape promotion',
    contentType: 'banner',
    locale: 'en',
    countryCode: null,
    status: 'scheduled',
    summary: 'A seasonal banner scheduled to go live automatically.',
    seoTitle: null,
    seoDescription: null,
    body: `Plan your winter escape early and beat the seasonal rush.`,
  },
];

function contentSnapshot(item) {
  return {
    slug: item.slug,
    title: item.title,
    contentType: item.contentType,
    locale: item.locale,
    countryCode: item.countryCode,
    summary: item.summary ?? null,
    body: item.body ?? '',
    seoTitle: item.seoTitle ?? null,
    seoDescription: item.seoDescription ?? null,
  };
}

async function seedContent(adminId) {
  let created = 0;

  for (const item of CONTENT_SEED) {
    const { rows } = await query(
      `INSERT INTO content_entries (
         slug, title, content_type, locale, country_code, status,
         summary, body, seo_title, seo_description,
         published_at, scheduled_for, created_by, updated_by
       )
       VALUES (
         $1, $2, $3, $4,
         (SELECT code FROM countries WHERE code = $5),
         $6, $7, $8, $9, $10,
         CASE WHEN $6 = 'published' THEN now() END,
         CASE WHEN $6 = 'scheduled' THEN now() + interval '2 days' END,
         $11, $11
       )
       ON CONFLICT DO NOTHING
       RETURNING id, status`,
      [
        item.slug,
        item.title,
        item.contentType,
        item.locale,
        item.countryCode,
        item.status,
        item.summary ?? null,
        item.body ?? '',
        item.seoTitle ?? null,
        item.seoDescription ?? null,
        adminId,
      ],
    );

    if (!rows[0]) continue;
    created += 1;

    await query(
      `INSERT INTO content_versions (entry_id, version, status, snapshot, note, created_by)
       VALUES ($1, 1, $2, $3::jsonb, 'Seeded demo content', $4)
       ON CONFLICT DO NOTHING`,
      [rows[0].id, rows[0].status, JSON.stringify(contentSnapshot(item)), adminId],
    );
  }

  console.log(`[seed] ${created} content entries ready.`);
}

async function seed() {
  await ensureUploadDir();

  await seedCountries();
  const userIds = await seedUsers();
  await seedPolicies(userIds.get('admin@visaflow.dev'));
  await seedContent(userIds.get('admin@visaflow.dev'));
  await seedApplications(userIds);
  await backfillDemoPayments();

  console.log('\n[seed] Done. Demo sign-ins:');
  for (const demo of DEMO_USERS) {
    console.log(`        ${demo.role.padEnd(9)} ${demo.email} / ${demo.password}`);
  }
}

seed()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());

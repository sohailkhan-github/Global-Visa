import { query, withTransaction } from '../../config/db.js';
import { ConflictError, NotFoundError, UnprocessableError } from '../../utils/errors.js';

/**
 * Content entries are keyed by slug + locale + country (NULL country = global).
 * Every mutation writes a row into content_versions so editors can inspect the
 * history and roll back. Editing published/approved content always returns the
 * entry to draft so it goes through review again.
 */

const ENTRY_SELECT = `
  e.id,
  e.slug,
  e.title,
  e.content_type    AS "contentType",
  e.locale,
  e.country_code    AS "countryCode",
  e.status,
  e.summary,
  e.body,
  e.seo_title       AS "seoTitle",
  e.seo_description AS "seoDescription",
  e.scheduled_for   AS "scheduledFor",
  e.published_at    AS "publishedAt",
  e.created_by      AS "createdBy",
  e.updated_by      AS "updatedBy",
  e.created_at      AS "createdAt",
  e.updated_at      AS "updatedAt",
  (SELECT COALESCE(MAX(v.version), 0) FROM content_versions v WHERE v.entry_id = e.id) AS version
`;

const COLUMN_MAP = {
  slug: 'slug',
  title: 'title',
  contentType: 'content_type',
  locale: 'locale',
  countryCode: 'country_code',
  summary: 'summary',
  body: 'body',
  seoTitle: 'seo_title',
  seoDescription: 'seo_description',
};

const ACTIONS = {
  submit: {
    from: ['draft'],
    to: 'in_review',
    note: 'Submitted for review',
  },
  approve: {
    from: ['draft', 'in_review'],
    to: 'approved',
    note: 'Approved',
  },
  request_changes: {
    from: ['in_review', 'approved', 'scheduled'],
    to: 'draft',
    note: 'Changes requested',
  },
  publish: {
    from: ['approved', 'scheduled', 'published'],
    to: 'published',
    note: 'Published',
  },
  schedule: {
    from: ['approved', 'scheduled'],
    to: 'scheduled',
    note: 'Scheduled',
  },
  unschedule: {
    from: ['scheduled'],
    to: 'approved',
    note: 'Schedule cancelled',
  },
  unpublish: {
    from: ['published'],
    to: 'draft',
    note: 'Unpublished',
  },
  archive: {
    from: ['draft', 'in_review', 'approved', 'scheduled', 'published'],
    to: 'archived',
    note: 'Archived',
  },
  restore: {
    from: ['archived'],
    to: 'draft',
    note: 'Restored to draft',
  },
};

function snapshotFrom(row) {
  return {
    slug: row.slug,
    title: row.title,
    contentType: row.contentType,
    locale: row.locale,
    countryCode: row.countryCode,
    summary: row.summary,
    body: row.body,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
  };
}

async function fetchEntry(client, id) {
  const runner = client ?? { query };
  const { rows } = await runner.query(
    `SELECT ${ENTRY_SELECT} FROM content_entries e WHERE e.id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

async function fetchEntryForUpdate(client, id) {
  const { rows } = await client.query(
    `SELECT ${ENTRY_SELECT} FROM content_entries e WHERE e.id = $1 FOR UPDATE`,
    [id],
  );
  return rows[0] ?? null;
}

async function insertVersion(client, entry, { note = null, userId = null } = {}) {
  const { rows } = await client.query(
    `SELECT COALESCE(MAX(version), 0) + 1 AS next
       FROM content_versions
      WHERE entry_id = $1`,
    [entry.id],
  );
  const version = rows[0].next;
  await client.query(
    `INSERT INTO content_versions (entry_id, version, status, snapshot, note, created_by)
     VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
    [entry.id, version, entry.status, JSON.stringify(snapshotFrom(entry)), note, userId],
  );
  return version;
}

/** Publish any scheduled entries whose time has arrived. Called on every read. */
export async function publishDueContent() {
  await query(
    `UPDATE content_entries
        SET status = 'published',
            published_at = COALESCE(scheduled_for, now()),
            scheduled_for = NULL
      WHERE status = 'scheduled'
        AND scheduled_for IS NOT NULL
        AND scheduled_for <= now()`,
  );
}

export async function listContent({ search, status, locale, country, contentType, limit }) {
  await publishDueContent();
  const conditions = [];
  const params = [];

  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(e.title ILIKE $${params.length} OR e.slug ILIKE $${params.length})`);
  }
  if (status) {
    params.push(status);
    conditions.push(`e.status = $${params.length}`);
  }
  if (locale) {
    params.push(locale);
    conditions.push(`e.locale = $${params.length}`);
  }
  if (country) {
    params.push(country);
    conditions.push(`e.country_code = $${params.length}`);
  }
  if (contentType) {
    params.push(contentType);
    conditions.push(`e.content_type = $${params.length}`);
  }
  params.push(limit);

  const { rows } = await query(
    `SELECT ${ENTRY_SELECT}
       FROM content_entries e
      ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
      ORDER BY e.updated_at DESC
      LIMIT $${params.length}`,
    params,
  );
  return rows;
}

export async function getContent(id) {
  await publishDueContent();
  const entry = await fetchEntry(null, id);
  if (!entry) throw new NotFoundError('Content entry not found.');

  const { rows: versions } = await query(
    `SELECT v.id,
            v.version,
            v.status,
            v.note,
            v.created_at AS "createdAt",
            u.full_name  AS "createdByName"
       FROM content_versions v
       LEFT JOIN users u ON u.id = v.created_by
      WHERE v.entry_id = $1
      ORDER BY v.version DESC`,
    [id],
  );

  return { ...entry, versions };
}

export async function createContent(input, userId) {
  try {
    return await withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO content_entries (
           slug, title, content_type, locale, country_code,
           summary, body, seo_title, seo_description, status, created_by, updated_by
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'draft', $10, $10)
         RETURNING id`,
        [
          input.slug,
          input.title,
          input.contentType ?? 'page',
          input.locale ?? 'en',
          input.countryCode ?? null,
          input.summary ?? null,
          input.body ?? '',
          input.seoTitle ?? null,
          input.seoDescription ?? null,
          userId,
        ],
      );
      const entry = await fetchEntry(client, rows[0].id);
      await insertVersion(client, entry, { note: 'Created', userId });
      return fetchEntry(client, entry.id);
    });
  } catch (err) {
    if (err.code === '23505') {
      throw new ConflictError(
        'An entry with this slug, locale and country already exists.',
      );
    }
    throw err;
  }
}

export async function updateContent(id, input, userId) {
  try {
    return await withTransaction(async (client) => {
      const current = await fetchEntryForUpdate(client, id);
      if (!current) throw new NotFoundError('Content entry not found.');

      const sets = [];
      const values = [];
      for (const [key, column] of Object.entries(COLUMN_MAP)) {
        if (input[key] !== undefined) {
          values.push(input[key]);
          sets.push(`${column} = $${values.length}`);
        }
      }

      // Any edit sends the entry back to draft for re-approval.
      sets.push(`status = 'draft'`, `scheduled_for = NULL`, `published_at = NULL`);
      values.push(userId);
      sets.push(`updated_by = $${values.length}`);
      values.push(id);

      await client.query(
        `UPDATE content_entries SET ${sets.join(', ')} WHERE id = $${values.length}`,
        values,
      );

      const entry = await fetchEntry(client, id);
      await insertVersion(client, entry, { note: 'Content updated', userId });
      return fetchEntry(client, id);
    });
  } catch (err) {
    if (err.code === '23505') {
      throw new ConflictError(
        'An entry with this slug, locale and country already exists.',
      );
    }
    throw err;
  }
}

export async function transitionContent(id, { action, scheduledFor, note }, userId) {
  const rule = ACTIONS[action];
  if (!rule) throw new UnprocessableError('Unknown content action.');

  return withTransaction(async (client) => {
    const current = await fetchEntryForUpdate(client, id);
    if (!current) throw new NotFoundError('Content entry not found.');

    if (!rule.from.includes(current.status)) {
      throw new ConflictError(
        `Cannot ${action.replace('_', ' ')} content that is "${current.status}".`,
      );
    }

    const sets = [`status = $1`];
    const values = [rule.to];

    if (action === 'schedule') {
      if (!scheduledFor) {
        throw new UnprocessableError('Choose a publication date and time.');
      }
      const when = new Date(scheduledFor);
      if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
        throw new UnprocessableError('The scheduled time must be in the future.');
      }
      values.push(when.toISOString());
      sets.push(`scheduled_for = $${values.length}`);
    } else if (action === 'unschedule' || action === 'unpublish') {
      sets.push('scheduled_for = NULL');
      if (action === 'unpublish') sets.push('published_at = NULL');
    } else if (action === 'publish') {
      sets.push('published_at = now()', 'scheduled_for = NULL');
    }

    values.push(userId);
    sets.push(`updated_by = $${values.length}`);
    values.push(id);

    await client.query(
      `UPDATE content_entries SET ${sets.join(', ')} WHERE id = $${values.length}`,
      values,
    );

    const entry = await fetchEntry(client, id);
    await insertVersion(client, entry, { note: note || rule.note, userId });
    return fetchEntry(client, id);
  });
}

export async function rollbackContent(id, { versionId, note }, userId) {
  try {
    return await withTransaction(async (client) => {
      const current = await fetchEntryForUpdate(client, id);
      if (!current) throw new NotFoundError('Content entry not found.');

      const { rows } = await client.query(
        `SELECT version, snapshot
           FROM content_versions
          WHERE id = $1 AND entry_id = $2`,
        [versionId, id],
      );
      const target = rows[0];
      if (!target) throw new NotFoundError('Content version not found.');

      const snap = target.snapshot;
      await client.query(
        `UPDATE content_entries
            SET slug = $1,
                title = $2,
                content_type = $3,
                locale = $4,
                country_code = $5,
                summary = $6,
                body = $7,
                seo_title = $8,
                seo_description = $9,
                status = 'draft',
                scheduled_for = NULL,
                published_at = NULL,
                updated_by = $10
          WHERE id = $11`,
        [
          snap.slug,
          snap.title,
          snap.contentType,
          snap.locale,
          snap.countryCode ?? null,
          snap.summary ?? null,
          snap.body ?? '',
          snap.seoTitle ?? null,
          snap.seoDescription ?? null,
          userId,
          id,
        ],
      );

      const entry = await fetchEntry(client, id);
      await insertVersion(client, entry, {
        note: note || `Rolled back to version ${target.version}`,
        userId,
      });
      return fetchEntry(client, id);
    });
  } catch (err) {
    if (err.code === '23505') {
      throw new ConflictError(
        'Rolling back would conflict with another entry (slug, locale and country).',
      );
    }
    throw err;
  }
}

function rankEntry(row, locale, country) {
  const countryMatch = Boolean(country) && row.countryCode === country;
  const localeMatch = row.locale === locale;
  if (countryMatch && localeMatch) return 0;
  if (!row.countryCode && localeMatch) return 1;
  if (countryMatch && row.locale === 'en') return 2;
  if (!row.countryCode && row.locale === 'en') return 3;
  return 9;
}

function pickBest(rows, locale, country) {
  let best = null;
  let bestRank = Infinity;
  for (const row of rows) {
    const rank = rankEntry(row, locale, country);
    if (rank < bestRank) {
      best = row;
      bestRank = rank;
    }
  }
  return best;
}

/**
 * Public resolution order:
 *   country + locale -> global locale -> country + en -> global en
 */
export async function getPublicContent(slug, { locale = 'en', country }) {
  await publishDueContent();
  const locales = [...new Set([locale, 'en'])];
  const { rows } = await query(
    `SELECT ${ENTRY_SELECT}
       FROM content_entries e
      WHERE e.slug = $1
        AND e.status = 'published'
        AND e.locale = ANY($2::text[])
        AND (e.country_code = $3 OR e.country_code IS NULL)`,
    [slug, locales, country ?? null],
  );
  return pickBest(rows, locale, country);
}

export async function listPublicContent({ locale = 'en', country, type, limit }) {
  await publishDueContent();
  const locales = [...new Set([locale, 'en'])];
  const { rows } = await query(
    `SELECT ${ENTRY_SELECT}
       FROM content_entries e
      WHERE e.status = 'published'
        AND e.locale = ANY($1::text[])
        AND (e.country_code = $2 OR e.country_code IS NULL)
        AND ($3::text IS NULL OR e.content_type = $3)
      ORDER BY e.updated_at DESC`,
    [locales, country ?? null, type ?? null],
  );

  const bySlug = new Map();
  for (const row of rows) {
    const existing = bySlug.get(row.slug);
    if (!existing || rankEntry(row, locale, country) < rankEntry(existing, locale, country)) {
      bySlug.set(row.slug, row);
    }
  }
  return [...bySlug.values()].slice(0, limit);
}

export async function getContentStats() {
  const { rows } = await query(
    `SELECT status, COUNT(*)::int AS count
       FROM content_entries
      GROUP BY status`,
  );
  const counts = Object.fromEntries(rows.map((row) => [row.status, row.count]));
  const { rows: localeRows } = await query(
    `SELECT locale, COUNT(*)::int AS count
       FROM content_entries
      GROUP BY locale
      ORDER BY count DESC`,
  );
  return {
    counts,
    total: rows.reduce((sum, row) => sum + row.count, 0),
    locales: localeRows,
  };
}

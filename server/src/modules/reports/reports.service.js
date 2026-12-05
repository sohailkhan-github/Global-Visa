import { query } from '../../config/db.js';

/**
 * Read-only analytics for the admin Reports & Analytics screen. All queries
 * share the same optional date window so the numbers stay consistent.
 */
export async function getReports({ from, to, months = 6 }) {
  const params = [];
  const conditions = [];

  if (from) {
    params.push(from);
    conditions.push(`a.created_at >= $${params.length}::timestamptz`);
  }
  if (to) {
    params.push(to);
    conditions.push(`a.created_at <= $${params.length}::timestamptz`);
  }
  const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const andWhere = (extra) =>
    [conditions.length ? conditions.join(' AND ') : null, extra]
      .filter(Boolean)
      .join(' AND ');

  const [
    statusResult,
    revenueResult,
    destinationResult,
    processingResult,
    userResult,
    contentResult,
    totalsResult,
  ] = await Promise.all([
    query(
      `SELECT status, COUNT(*)::int AS count
         FROM applications a
         ${whereSql}
        GROUP BY status`,
      params,
    ),
    query(
      `SELECT to_char(date_trunc('month', a.created_at), 'YYYY-MM') AS month,
              COUNT(*)::int AS applications,
              COALESCE(SUM(a.fee_cents) FILTER (WHERE a.payment_status = 'paid'), 0)::bigint
                AS "revenueCents"
         FROM applications a
         ${whereSql}
        GROUP BY 1
        ORDER BY 1 DESC
        LIMIT $${params.length + 1}`,
      [...params, months],
    ),
    query(
      `SELECT c.code AS "countryCode",
              c.name AS "countryName",
              COUNT(*)::int AS applications,
              COALESCE(SUM(a.fee_cents) FILTER (WHERE a.payment_status = 'paid'), 0)::bigint
                AS "revenueCents"
         FROM applications a
         JOIN visa_policies p ON p.id = a.policy_id
         JOIN countries c ON c.id = p.country_id
         ${whereSql}
        GROUP BY 1, 2
        ORDER BY applications DESC, "revenueCents" DESC
        LIMIT 8`,
      params,
    ),
    query(
      `SELECT COUNT(*)::int AS approved,
              ROUND(AVG(EXTRACT(EPOCH FROM (a.updated_at - a.created_at)) / 86400)::numeric, 1)
                AS "avgDays"
         FROM applications a
        WHERE ${andWhere(`a.status = 'approved'`)}`,
      params,
    ),
    query(
      `SELECT role, COUNT(*)::int AS count
         FROM users
        GROUP BY role`,
    ),
    query(
      `SELECT status, COUNT(*)::int AS count
         FROM content_entries
        GROUP BY status`,
    ),
    query(
      `SELECT COUNT(*)::int AS applications,
              COUNT(*) FILTER (WHERE payment_status = 'paid')::int AS paid,
              COALESCE(SUM(fee_cents) FILTER (WHERE payment_status = 'paid'), 0)::bigint
                AS "revenueCents"
         FROM applications a
         ${whereSql}`,
      params,
    ),
  ]);

  const statuses = Object.fromEntries(statusResult.rows.map((row) => [row.status, row.count]));
  const approved = statuses.approved ?? 0;
  const rejected = statuses.rejected ?? 0;
  const decided = approved + rejected;

  return {
    range: { from: from ?? null, to: to ?? null },
    totals: {
      applications: totalsResult.rows[0].applications,
      paid: totalsResult.rows[0].paid,
      revenueCents: Number(totalsResult.rows[0].revenueCents),
      approved,
      rejected,
      approvalRate: decided ? Math.round((approved / decided) * 100) : null,
      avgProcessingDays: processingResult.rows[0].avgDays,
    },
    statuses,
    revenue: revenueResult.rows.map((row) => ({
      month: row.month,
      applications: row.applications,
      revenueCents: Number(row.revenueCents),
    })),
    destinations: destinationResult.rows.map((row) => ({
      countryCode: row.countryCode,
      countryName: row.countryName,
      applications: row.applications,
      revenueCents: Number(row.revenueCents),
    })),
    users: Object.fromEntries(userResult.rows.map((row) => [row.role, row.count])),
    content: Object.fromEntries(contentResult.rows.map((row) => [row.status, row.count])),
  };
}

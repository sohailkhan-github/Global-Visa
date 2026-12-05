import { query } from '../../config/db.js';

export async function listCountries({ active, hasPolicies, search, region }) {
  const conditions = [];
  const params = [];

  if (active !== undefined) {
    params.push(active);
    conditions.push(`c.is_active = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(c.name ILIKE $${params.length} OR c.code ILIKE $${params.length})`);
  }
  if (region) {
    params.push(region);
    conditions.push(`c.region = $${params.length}`);
  }
  if (hasPolicies) {
    conditions.push(`EXISTS (
      SELECT 1 FROM visa_policies p2
       WHERE p2.country_id = c.id AND p2.is_active
    )`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await query(
    `SELECT c.id,
            c.code,
            c.name,
            c.region,
            c.is_active AS "isActive",
            COUNT(p.id) FILTER (WHERE p.is_active)::int AS "policyCount"
       FROM countries c
       LEFT JOIN visa_policies p ON p.country_id = c.id
       ${where}
      GROUP BY c.id
      ORDER BY c.name ASC`,
    params,
  );

  return rows;
}

export async function getCountryByCode(code) {
  const { rows } = await query(
    `SELECT id, code, name, region, is_active AS "isActive"
       FROM countries WHERE code = $1`,
    [code],
  );
  return rows[0] ?? null;
}

export async function listCountryCodes() {
  const { rows } = await query(
    'SELECT code FROM countries WHERE is_active = true ORDER BY code',
  );
  return rows.map((row) => row.code);
}

export async function createCountry({ code, name, region, isActive }) {
  const { rows } = await query(
    `INSERT INTO countries (code, name, region, is_active)
     VALUES ($1, $2, $3, $4)
     RETURNING id, code, name, region, is_active AS "isActive"`,
    [code, name, region || null, isActive],
  );
  return rows[0];
}

export async function updateCountry(code, { name, region, isActive }) {
  const updates = [];
  const values = [];

  if (name !== undefined) {
    values.push(name);
    updates.push(`name = $${values.length}`);
  }
  if (region !== undefined) {
    values.push(region || null);
    updates.push(`region = $${values.length}`);
  }
  if (isActive !== undefined) {
    values.push(isActive);
    updates.push(`is_active = $${values.length}`);
  }

  values.push(code);
  const { rows } = await query(
    `UPDATE countries
        SET ${updates.join(', ')}
      WHERE code = $${values.length}
      RETURNING id, code, name, region, is_active AS "isActive"`,
    values,
  );
  return rows[0] ?? null;
}

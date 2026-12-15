#!/usr/bin/env node
// Turns Row-Level Security on for every table this app creates at runtime.
//
// The app keeps every collection in a `tbl_<name>` table inside the `public`
// schema. Those tables are created on first use (CREATE TABLE IF NOT EXISTS),
// so any table added later starts with RLS off and only becomes protected if
// someone remembers to turn it on. This script makes that a single command.
//
//   node scripts/enable-rls.js            # dry run: list what would change
//   node scripts/enable-rls.js --apply    # turn RLS on
//
// Safe to run repeatedly. It does not touch data.

const { Pool } = require('pg');
const { SUPABASE_ROOT_CA } = require('../lib/db/supabase-ca.js');

async function main() {
  const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString) {
    console.error('Set DATABASE_URL (or SUPABASE_DATABASE_URL / POSTGRES_URL) first.');
    process.exit(1);
  }
  const apply = process.argv.includes('--apply');
  const isSupabase = connectionString.includes('supabase');
  const pool = new Pool({
    connectionString,
    ssl: isSupabase ? { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true } : undefined,
  });

  try {
    const { rows } = await pool.query(`
      SELECT tablename, rowsecurity
      FROM pg_tables
      WHERE schemaname = 'public' AND tablename LIKE 'tbl\\_%'
      ORDER BY tablename
    `);
    const missing = rows.filter((r) => !r.rowsecurity);
    console.log(`${rows.length} app tables found, ${missing.length} without RLS.`);
    for (const row of missing) console.log(`  ${apply ? 'enabling' : 'would enable'}: ${row.tablename}`);
    if (apply) {
      for (const row of missing) {
        await pool.query(`ALTER TABLE "${row.tablename}" ENABLE ROW LEVEL SECURITY`);
      }
      console.log(`RLS enabled on ${missing.length} table(s).`);
    } else if (missing.length > 0) {
      console.log('Re-run with --apply to enable RLS on these tables.');
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});

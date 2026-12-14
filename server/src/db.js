import pg from "pg";

// One shared connection pool for the whole app.
// Hosted Postgres (Supabase, Neon) needs SSL; a local database doesn't.
const isLocal = /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL || "");

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocal ? false : { rejectUnauthorized: false },
});

export const query = (text, params) => pool.query(text, params);

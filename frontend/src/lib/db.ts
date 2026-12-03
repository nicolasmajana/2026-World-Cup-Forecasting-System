import "server-only";
import SNAPSHOT from "../data/snapshot";

// The 2026 World Cup is over and the data is frozen. Rather than keep a live
// Supabase connection the site depends on (a paused free-tier project took the
// whole site down with 500s), every query result is captured once into
// src/data/snapshot.ts and served from there. The site is now a static archive
// with no database dependency.
//
// Two modes:
//   serve   (default)         - look the result up in the bundled snapshot.
//   record  (SNAPSHOT_RECORD) - hit Postgres and capture every result, used
//                               only by scripts/snapshot.mts to (re)build the
//                               snapshot. pg is imported lazily so the normal
//                               build never needs it.

type Row = Record<string, unknown>;

const RECORD = process.env.SNAPSHOT_RECORD === "1";

/** Stable key for a (sql, params) pair; whitespace-insensitive on the SQL. */
function keyOf(text: string, params?: unknown[]): string {
  return JSON.stringify([text.replace(/\s+/g, " ").trim(), params ?? []]);
}

// ---- serve mode ---------------------------------------------------------
const served = new Map<string, Row[]>(
  (SNAPSHOT as { key: string; rows: Row[] }[]).map((e) => [e.key, e.rows]),
);

// ---- record mode --------------------------------------------------------
type Rec = { key: string; rows: Row[] };
const g = globalThis as unknown as {
  __rec?: Rec[];
  __pgPool?: import("pg").Pool;
};

async function getPool() {
  if (!g.__pgPool) {
    const { Pool } = await import("pg");
    g.__pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 3,
      idleTimeoutMillis: 10_000,
    });
  }
  return g.__pgPool;
}

export async function query<T = Row>(
  text: string,
  params?: unknown[],
): Promise<T[]> {
  if (RECORD) {
    const res = await (await getPool()).query(text, params);
    (g.__rec ??= []).push({ key: keyOf(text, params), rows: res.rows });
    return res.rows as T[];
  }
  const rows = served.get(keyOf(text, params));
  if (!rows) {
    throw new Error(
      `No snapshot for query: ${text.replace(/\s+/g, " ").trim().slice(0, 120)}`,
    );
  }
  return rows as T[];
}

import pg from 'pg';
import crypto from 'crypto';

const { Pool } = pg;

const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://deb_tracker:deb_tracker_2026@localhost:5432/deb_tracker';

let pool;
let readyPromise;

async function migrate(p) {
  await p.query(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      category TEXT NOT NULL,
      description TEXT DEFAULT '',
      date TEXT NOT NULL,
      is_recurring INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS debts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      emoji TEXT DEFAULT '💳',
      initial_balance REAL NOT NULL,
      current_balance REAL NOT NULL,
      min_payment REAL DEFAULT 0,
      color TEXT DEFAULT '#6b7280',
      paid INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS custom_categories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      icon TEXT DEFAULT '📌',
      color TEXT DEFAULT '#6b7280',
      created_at TEXT NOT NULL DEFAULT now()
    );
    CREATE TABLE IF NOT EXISTS user_config (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      value TEXT DEFAULT '',
      UNIQUE(user_id, key)
    );
    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_expenses_user ON expenses(user_id);
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
    CREATE INDEX IF NOT EXISTS idx_debts_user ON debts(user_id);
    CREATE INDEX IF NOT EXISTS idx_categories_user ON custom_categories(user_id);
    CREATE INDEX IF NOT EXISTS idx_config_user ON user_config(user_id);
  `);

  // Migraciones incrementales (para bases de datos que ya existen)
  await p.query(`ALTER TABLE expenses ADD COLUMN IF NOT EXISTS icon TEXT DEFAULT ''`);
  await p.query(`ALTER TABLE debts ADD COLUMN IF NOT EXISTS icon_url TEXT DEFAULT ''`);
  await p.query(`ALTER TABLE debts ADD COLUMN IF NOT EXISTS annual_rate REAL DEFAULT 0`);
  // Fecha a la que corresponde el saldo actual (AAAA-MM-DD). Las deudas que ya
  // existían toman la fecha de esta migración.
  await p.query(`ALTER TABLE debts ADD COLUMN IF NOT EXISTS balance_date TEXT`);
  // Día de corte de la tarjeta (1-31); 0 = sin día de corte.
  await p.query(`ALTER TABLE debts ADD COLUMN IF NOT EXISTS cutoff_day INTEGER DEFAULT 0`);
  await p.query(
    `UPDATE debts SET balance_date = to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD')
     WHERE balance_date IS NULL OR balance_date = ''`
  );

  console.log('PostgreSQL migration OK');
}

/** Devuelve el pool ya migrado. Todas las llamadas esperan a la misma migración. */
export function getDb() {
  if (!readyPromise) {
    pool = new Pool({ connectionString: DATABASE_URL });
    readyPromise = migrate(pool)
      .then(() => pool)
      .catch((err) => {
        console.error('Migration error:', err.message);
        readyPromise = null;
        throw err;
      });
  }
  return readyPromise;
}

export async function query(sql, params = []) {
  const p = await getDb();
  const result = await p.query(sql, params);
  return result.rows;
}

export async function one(sql, params = []) {
  const rows = await query(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

export async function run(sql, params = []) {
  const p = await getDb();
  const result = await p.query(sql, params);
  return { rowCount: result.rowCount, rows: result.rows };
}

export function newId() {
  return crypto.randomUUID();
}

export async function closeDb() {
  if (pool) await pool.end();
  pool = null;
  readyPromise = null;
}

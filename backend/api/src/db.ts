import pg from "pg";
import { config } from "./config.js";

export const pool = new pg.Pool(
  config.DATABASE_URL
    ? { connectionString: config.DATABASE_URL }
    : {
        host: config.DB_HOST,
        port: config.DB_PORT,
        database: config.DB_NAME,
        user: config.DB_USER,
        password: config.DB_PASSWORD,
        // RDS enforces TLS (rds.force_ssl=1). Production should pin the RDS CA bundle.
        ssl: config.NODE_ENV === "production" ? { rejectUnauthorized: true } : undefined,
      },
);

/**
 * Run fn in a transaction scoped to one user. Row-level security policies read
 * app.user_id, so a query here can only see that user's rows. Outside withUser
 * the setting is empty and user tables return nothing (fails closed).
 */
export async function withUser<T>(userId: string, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT set_config('app.user_id', $1, true)", [userId]);
    const out = await fn(client);
    await client.query("COMMIT");
    return out;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// Applies backend/db/migrations/*.sql in name order, once each.
// Locally: run before the server (docker-compose). In AWS: run as a one-off ECS task per deploy.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { pool } from "./db.js";

const dir = process.env.MIGRATIONS_DIR ?? path.resolve("db/migrations");

const client = await pool.connect();
try {
  await client.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  await client.query("SELECT pg_advisory_lock(727001)"); // one migrator at a time
  const done = new Set((await client.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  for (const f of (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(f)) continue;
    await client.query("BEGIN");
    try {
      await client.query(await readFile(path.join(dir, f), "utf8"));
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [f]);
      await client.query("COMMIT");
      console.log(`applied ${f}`);
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    }
  }
} finally {
  await client.query("SELECT pg_advisory_unlock(727001)").catch(() => {});
  client.release();
  await pool.end();
}

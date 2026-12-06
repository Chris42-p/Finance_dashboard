import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import { randomUUID } from "node:crypto";
import { config, corsOrigins } from "./config.js";
import { pool } from "./db.js";
import { propertyRoutes } from "./routes/properties.js";

const app = Fastify({
  genReqId: () => randomUUID(),
  logger: {
    level: config.NODE_ENV === "production" ? "info" : "debug",
    // Never log credentials or request bodies (they can hold financial data).
    redact: ["req.headers.authorization", "req.headers.cookie", "req.headers['x-dev-user']"],
  },
});

await app.register(helmet);
await app.register(cors, { origin: corsOrigins, credentials: false });
await app.register(rateLimit, { max: 300, timeWindow: "1 minute" });

// Liveness: process is up. Used by the ALB target group.
app.get("/health", async () => ({ ok: true }));
// Readiness: can reach the database.
app.get("/ready", async (_req, reply) => {
  try {
    await pool.query("SELECT 1");
    return { ok: true };
  } catch {
    return reply.code(503).send({ ok: false });
  }
});

await app.register(propertyRoutes, { prefix: "/v1" });

app.setErrorHandler((err, req, reply) => {
  req.log.error({ err: { message: err.message, code: err.code } }, "request failed");
  const status = err.statusCode && err.statusCode < 500 ? err.statusCode : 500;
  reply.code(status).send({ error: status === 500 ? "internal_error" : err.message, requestId: req.id });
});

const close = async () => {
  await app.close();
  await pool.end();
  process.exit(0);
};
process.on("SIGTERM", close); // ECS sends SIGTERM on scale-in and deploys
process.on("SIGINT", close);

await app.listen({ port: config.PORT, host: "0.0.0.0" });

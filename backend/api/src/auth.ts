import type { FastifyReply, FastifyRequest } from "fastify";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { config } from "./config.js";
import { pool } from "./db.js";

declare module "fastify" {
  interface FastifyRequest {
    user?: { id: string; sub: string; groups: string[] };
  }
}

const issuer = config.COGNITO_USER_POOL_ID
  ? `https://cognito-idp.${config.AWS_REGION}.amazonaws.com/${config.COGNITO_USER_POOL_ID}`
  : undefined;
const jwks = issuer ? createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`)) : undefined;

async function subFromRequest(req: FastifyRequest): Promise<{ sub: string; groups: string[] } | null> {
  if (config.AUTH_MODE === "dev") {
    // Local only: config.ts refuses to start with dev auth in production.
    const sub = req.headers["x-dev-user"];
    return typeof sub === "string" && sub ? { sub, groups: [] } : null;
  }
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ") || !jwks || !issuer) return null;
  const { payload } = await jwtVerify(h.slice(7), jwks, { issuer });
  // Cognito access tokens carry client_id instead of aud.
  if (payload.token_use !== "access" || payload.client_id !== config.COGNITO_CLIENT_ID) return null;
  const groups = Array.isArray(payload["cognito:groups"]) ? (payload["cognito:groups"] as string[]) : [];
  return { sub: String(payload.sub), groups };
}

/** preHandler: 401 unless a valid user. Creates the users row on first sight. */
export async function requireUser(req: FastifyRequest, reply: FastifyReply) {
  let who: { sub: string; groups: string[] } | null = null;
  try {
    who = await subFromRequest(req);
  } catch {
    who = null; // never log the token
  }
  if (!who) return reply.code(401).send({ error: "unauthorized", requestId: req.id });
  const { rows } = await pool.query<{ id: string }>(
    `INSERT INTO users (cognito_sub) VALUES ($1)
     ON CONFLICT (cognito_sub) DO UPDATE SET cognito_sub = excluded.cognito_sub
     RETURNING id`,
    [who.sub],
  );
  req.user = { id: rows[0]!.id, sub: who.sub, groups: who.groups };
}

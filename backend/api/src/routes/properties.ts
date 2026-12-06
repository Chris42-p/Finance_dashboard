import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireUser } from "../auth.js";
import { pool, withUser } from "../db.js";

const NearbyQuery = z.object({
  kind: z.enum(["park", "school", "food", "transit", "other"]),
  radius_m: z.coerce.number().int().min(50).max(10_000).default(1000),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
const Params = z.object({ id: z.string().uuid() });

export async function propertyRoutes(app: FastifyInstance) {
  app.addHook("preHandler", requireUser);

  // Candidate properties for the signed-in user (RLS scopes the rows).
  app.get("/properties", async (req) => {
    return withUser(req.user!.id, async (c) => {
      const { rows } = await c.query(
        `SELECT id, label, listing_url, price, rent,
                ST_Y(geom::geometry) AS lat, ST_X(geom::geometry) AS lon
           FROM research_properties ORDER BY created_at DESC`,
      );
      return { items: rows };
    });
  });

  // Points of interest near one of the user's properties, nearest first.
  app.get("/properties/:id/nearby", async (req, reply) => {
    const p = Params.safeParse(req.params);
    const q = NearbyQuery.safeParse(req.query);
    if (!p.success || !q.success) {
      return reply.code(400).send({ error: "invalid_input", issues: [p.error?.issues, q.error?.issues].flat().filter(Boolean) });
    }
    const home = await withUser(req.user!.id, (c) =>
      c.query<{ geom: string }>("SELECT geom FROM research_properties WHERE id = $1 AND geom IS NOT NULL", [p.data.id]),
    );
    if (!home.rows[0]) return reply.code(404).send({ error: "not_found" });
    // pois is shared reference data, not user data, so it uses the pool directly.
    const { rows } = await pool.query(
      `SELECT name, kind, source, licence, as_of,
              round(ST_Distance(geom, $1::geography))::int AS distance_m
         FROM pois
        WHERE kind = $2 AND ST_DWithin(geom, $1::geography, $3)
        ORDER BY geom <-> $1::geography
        LIMIT $4`,
      [home.rows[0].geom, q.data.kind, q.data.radius_m, q.data.limit],
    );
    return { items: rows, radius_m: q.data.radius_m };
  });
}

import { z } from "zod";

// All configuration comes from environment variables (12-factor), so the same
// image runs locally (from .env) and in ECS (from the task definition and
// Secrets Manager). Nothing here is hard-coded per environment.
const Env = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().optional(),
  // In ECS the RDS-managed secret is injected as separate fields.
  DB_HOST: z.string().optional(),
  DB_PORT: z.coerce.number().default(5432),
  DB_NAME: z.string().optional(),
  DB_USER: z.string().optional(),
  DB_PASSWORD: z.string().optional(),
  AUTH_MODE: z.enum(["cognito", "dev"]).default("cognito"),
  COGNITO_USER_POOL_ID: z.string().optional(),
  COGNITO_CLIENT_ID: z.string().optional(),
  AWS_REGION: z.string().default("ca-central-1"),
  CORS_ORIGINS: z.string().default(""),
});

export const config = Env.parse(process.env);

if (config.NODE_ENV === "production" && config.AUTH_MODE === "dev") {
  throw new Error("AUTH_MODE=dev is not allowed in production");
}

export const corsOrigins = config.CORS_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean);

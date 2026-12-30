import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(10).default(0),
  MONGODB_URI: z.string().min(1, "MONGODB_URI is required"),
  JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  FRONTEND_ORIGIN: z.string()
    .url("FRONTEND_ORIGIN must be a valid URL")
    .refine((value) => new URL(value).origin === value, "FRONTEND_ORIGIN must be an origin without a path"),
  COOKIE_SECURE: z.enum(["true", "false"]).default("false").transform((value) => value === "true"),
  COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("lax")
}).superRefine((config, context) => {
  if (config.NODE_ENV === "production" && !config.COOKIE_SECURE) {
    context.addIssue({
      code: "custom",
      path: ["COOKIE_SECURE"],
      message: "COOKIE_SECURE must be true in production"
    });
  }
  if (config.COOKIE_SAME_SITE === "none" && !config.COOKIE_SECURE) {
    context.addIssue({
      code: "custom",
      path: ["COOKIE_SECURE"],
      message: "COOKIE_SECURE must be true when COOKIE_SAME_SITE is none"
    });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

import { z } from "zod";

const emailSchema = z.string().trim().email("Enter a valid email address").max(254).transform((value) => value.toLowerCase());
const passwordSchema = z.string()
  .min(8, "Password must be at least 8 characters")
  .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be 72 bytes or fewer");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(60, "Name must be 60 characters or fewer"),
  email: emailSchema,
  password: passwordSchema
}).strict();

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required").refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Invalid email or password")
}).strict();

import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier");

export const createConversationSchema = z.object({
  recipientId: objectIdSchema
}).strict();

export const conversationIdParamsSchema = z.object({
  conversationId: objectIdSchema
}).strict();

export const messageSchema = z.object({
  text: z.string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(4000, "Message must be 4000 characters or fewer")
}).strict();

export const messageEventSchema = z.object({
  conversationId: objectIdSchema,
  text: z.string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(4000, "Message must be 4000 characters or fewer")
}).strict();

export const messageListQuerySchema = z.object({
  cursor: objectIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
}).strict();

export const messageStatusEventSchema = z.object({
  conversationId: objectIdSchema,
  messageId: objectIdSchema
}).strict();

export const conversationEventSchema = z.object({
  conversationId: objectIdSchema
}).strict();

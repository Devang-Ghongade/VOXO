import { Router } from "express";
import * as conversationController from "../controllers/conversationController.js";
import { authenticate } from "../middleware/authenticate.js";
import { messageLimiter } from "../middleware/rateLimiters.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  conversationIdParamsSchema,
  createConversationSchema,
  messageListQuerySchema,
  messageSchema
} from "../validators/conversationSchemas.js";

export const conversationRouter = Router();

conversationRouter.use(authenticate);
conversationRouter.get("/", asyncHandler(conversationController.listConversations));
conversationRouter.post(
  "/",
  validate(createConversationSchema),
  asyncHandler(conversationController.startConversation)
);
conversationRouter.get(
  "/:conversationId/messages",
  validate(conversationIdParamsSchema, "params"),
  validate(messageListQuerySchema, "query"),
  asyncHandler(conversationController.getMessages)
);
conversationRouter.post(
  "/:conversationId/messages",
  messageLimiter,
  validate(conversationIdParamsSchema, "params"),
  validate(messageSchema),
  asyncHandler(conversationController.sendMessage)
);

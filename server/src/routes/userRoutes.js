import { Router } from "express";
import { searchUsers } from "../controllers/userController.js";
import { authenticate } from "../middleware/authenticate.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { searchUsersSchema } from "../validators/userSchemas.js";

export const userRouter = Router();

userRouter.get("/search", authenticate, validate(searchUsersSchema, "query"), asyncHandler(searchUsers));

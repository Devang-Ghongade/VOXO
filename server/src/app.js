import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { crossOriginProtection } from "./middleware/crossOriginProtection.js";
import { errorHandler, notFound } from "./middleware/errorHandler.js";
import { apiLimiter } from "./middleware/rateLimiters.js";
import { authRouter } from "./routes/authRoutes.js";
import { conversationRouter } from "./routes/conversationRoutes.js";
import { userRouter } from "./routes/userRoutes.js";

export const app = express();
app.set("io", null);
app.set("trust proxy", env.TRUST_PROXY_HOPS);

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({
  origin: env.FRONTEND_ORIGIN,
  credentials: true,
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"]
}));
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());
app.use("/api/v1", crossOriginProtection);
app.use("/api/v1", apiLimiter);

function liveHealth(request, response) {
  response.status(200).json({ status: "ok" });
}

app.get("/api/v1/health", liveHealth);
app.get("/api/v1/health/live", liveHealth);
app.get("/api/v1/health/ready", async (request, response) => {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return response.status(503).json({ status: "not_ready", database: "unavailable" });
  }

  try {
    await mongoose.connection.db.admin().ping();
  } catch {
    return response.status(503).json({ status: "not_ready", database: "unavailable" });
  }

  return response.status(200).json({ status: "ready", database: "connected" });
});
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/conversations", conversationRouter);
app.use(notFound);
app.use(errorHandler);

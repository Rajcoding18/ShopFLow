
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";

import authRoutes from "./modules/auth/auth.routes.js";
import shopRoutes from "./modules/shops/shop.routes.js";
import subscriptionRoutes from "./modules/subscriptions/subscription.routes.js";
import platformAdminRoutes from "./modules/platform-admin/platform-admin.routes.js";

import {
  notFoundHandler,
  errorHandler,
} from "./middleware/error.middleware.js";

const app = express();

app.disable("x-powered-by");

const allowedOrigin =
  process.env.CLIENT_URL || "http://localhost:5173";

app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
  })
);

app.use((req, res, next) => {
  const changesData = ["POST", "PUT", "PATCH", "DELETE"].includes(
    req.method
  );

  const origin = req.get("Origin");

  if (changesData && origin && origin !== allowedOrigin) {
    return res.status(403).json({
      success: false,
      message: "Request origin is not allowed",
    });
  }

  next();
});

app.use(express.json({ limit: "20kb" }));
app.use(cookieParser());

app.get("/api/health", (req, res) => {
  const databaseConnected = mongoose.connection.readyState === 1;

  return res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected
      ? "ShopFlow API and database are working"
      : "API is running, but database is not connected",
    database: databaseConnected ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

// Authentication and shop routes
app.use("/api/auth", authRoutes);
app.use("/api/shops", shopRoutes);

// Subscription and plan routes
app.use("/api/subscriptions", subscriptionRoutes);

// Platform administration routes
app.use("/api/platform-admin", platformAdminRoutes);

// Keep these handlers last
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

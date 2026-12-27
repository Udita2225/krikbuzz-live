import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import http from "node:http";

import pool from "./db.js";
import authRoutes from "./routes/auth.js";
import matchRoutes from "./routes/matches.js";
import predictionRoutes from "./routes/predictions.js";
import chatRoutes from "./routes/chat.js";
import askRoutes from "./routes/ask.js";
import adminRoutes from "./routes/admin.js";

import {
  authenticate,
  authorize
} from "./middleware/auth.js";

import {
  startSimulator
} from "./services/simulator.js";

import {
  initializeWebSocket,
  broadcastBall,
  broadcastCommentary
} from "./realtime/websocket.js";

import {
  scheduleCommentary
} from "./services/commentaryService.js";

dotenv.config();

if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET is not configured");
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not configured");
}

const app = express();
const PORT = Number(process.env.PORT) || 5000;

app.disable("x-powered-by");

// Allowed frontend origins
const allowedOrigins = (
  process.env.FRONTEND_URL ||
  "http://localhost:5173"
)
  .split(",")
  .map(origin => origin.trim())
  .filter(Boolean);

// Middleware
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(null, false);
  }
}));

app.use(express.json({ limit: "16kb" }));

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);
app.use("/api/matches", adminRoutes);

// Root endpoint
app.get("/", (req, res) => {
  res.json({
    service: "Krikbuzz Live API",
    status: "running",
    health: "/api/health"
  });
});

// Health check
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");

    res.status(200).json({
      status: "ok",
      service: "Krikbuzz Live API",
      database: "connected"
    });

  } catch (error) {
    res.status(503).json({
      status: "unavailable",
      service: "Krikbuzz Live API",
      database: "disconnected"
    });
  }
});

// Protected user endpoint
app.get("/api/auth/me", authenticate, (req, res) => {
  res.json({
    message: "Authenticated successfully",
    user: req.user
  });
});

// Protected admin endpoint
app.get(
  "/api/admin/check",
  authenticate,
  authorize("admin"),
  (req, res) => {
    res.json({
      message: "Admin access granted"
    });
  }
);

// Unknown API routes
app.use((req, res) => {
  res.status(404).json({
    message: "Endpoint not found"
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error("Request error:", error.message);

  if (res.headersSent) {
    return next(error);
  }

  const status = error.status || 500;

  res.status(status).json({
    message: status === 413
      ? "Request body is too large"
      : status === 400
        ? "Invalid request body"
        : "Internal server error"
  });
});

// Create HTTP server
const server = http.createServer(app);

initializeWebSocket(server);

// Start server
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);

  startSimulator(ball => {
    broadcastBall(ball);
    scheduleCommentary(ball, broadcastCommentary);
  });
});
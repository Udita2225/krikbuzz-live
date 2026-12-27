import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import pool from "./db.js";
import authRoutes from "./routes/auth.js";
import { authenticate, authorize } from "./middleware/auth.js";
import { startSimulator } from "./services/simulator.js";
import matchRoutes from "./routes/matches.js";
import predictionRoutes from "./routes/predictions.js";
import http from "node:http";
import chatRoutes from "./routes/chat.js";
import askRoutes from "./routes/ask.js";
import adminRoutes from "./routes/admin.js";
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

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", predictionRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);
app.use("/api/matches", adminRoutes);
// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "Krikbuzz Live API"
  });
});

// Database connection test
app.get("/api/db-test", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");

    res.status(200).json({
      status: "success",
      message: "Database connected successfully",
      timestamp: result.rows[0].now
    });

  } catch (error) {
    console.error(
      "Database connection error:",
      error.message
    );

    res.status(500).json({
      status: "error",
      message: "Database connection failed"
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

// Create HTTP server
const server = http.createServer(app);

// Initialize WebSocket server
initializeWebSocket(server);

// Start server
server.listen(PORT, () => {
  console.log(
    `Server running on http://localhost:${PORT}`
  );

  startSimulator((ball) => {

    // Broadcast delivery immediately
    broadcastBall(ball);

    // Generate AI commentary asynchronously
    // scheduleCommentary(ball, broadcastCommentary);

  });
});
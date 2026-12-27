import express from "express";
import pool from "../db.js";

import {
  authenticate,
  authorize
} from "../middleware/auth.js";
import { moderateMessage } from "../services/aiService.js";
import {
  chatRateLimiter
} from "../middleware/chatRateLimiter.js";

const router = express.Router();

// Fetch recent chat messages
router.get("/:id/chat", async (req, res) => {
  try {
    const matchId = req.params.id;

    const match = await pool.query(
      "SELECT id FROM matches WHERE id = $1",
      [matchId]
    );

    if (match.rows.length === 0) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    const result = await pool.query(
      `SELECT *
       FROM (
         SELECT
           c.id,
           c.match_id,
           c.user_id,
           u.name,
           c.message,
           c.created_at
         FROM chat_messages c
         JOIN users u ON c.user_id = u.id
         WHERE c.match_id = $1
         ORDER BY c.id DESC
         LIMIT 50
       ) AS recent_messages
       ORDER BY id ASC`,
      [matchId]
    );

    res.json(result.rows);

  } catch (error) {
    console.error("Chat fetch error:", error.message);

    res.status(500).json({
      message: "Failed to fetch chat messages"
    });
  }
});

// Send a chat message
router.post(
  "/:id/chat",
  authenticate,
  authorize("fan", "admin"),
  chatRateLimiter,
  async (req, res) => {

    try {
      const matchId = req.params.id;
      const message = req.body?.text ?? req.body?.message;
      if (
        typeof message !== "string" ||
        message.trim().length === 0
      ) {
        return res.status(400).json({
          message: "Message cannot be empty"
        });
      }

      const cleanMessage = message.trim();

      if (cleanMessage.length > 500) {
        return res.status(400).json({
          message: "Message cannot exceed 500 characters"
        });
      }

      const match = await pool.query(
        "SELECT id FROM matches WHERE id = $1",
        [matchId]
      );

      if (match.rows.length === 0) {
        return res.status(404).json({
          message: "Match not found"
        });
      }

      // AI moderation will be added here.

           // AI moderation before storing the message
      let moderation;

      try {
        moderation = await moderateMessage(cleanMessage);
      } catch (error) {
        console.error("Moderation error:", error.message);

        return res.status(503).json({
          message: "Chat moderation is temporarily unavailable. Please try again."
        });
      }

      if (!moderation.allowed) {
        return res.status(422).json({
          message: "Message rejected by AI moderation.",
          reason: moderation.reason
        });
      }

      // Store message only if AI moderation approves it
      const result = await pool.query(
        `WITH inserted AS (
           INSERT INTO chat_messages (
             user_id,
             match_id,
             message
           )
           VALUES ($1, $2, $3)
           RETURNING *
         )
         SELECT inserted.*, users.name
         FROM inserted
         JOIN users ON inserted.user_id = users.id`,
        [
          req.user.id,
          matchId,
          cleanMessage
        ]
      );

      return res.status(201).json({
        message: "Message sent successfully",
        chat: result.rows[0]
      });

    } catch (error) {
      console.error("Chat send error:", error.message);

      return res.status(500).json({
        message: "Failed to send message"
      });
    }
  }
);

export default router;
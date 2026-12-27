import express from "express";
import pool from "../db.js";

import {
  authenticate,
  authorize
} from "../middleware/auth.js";

import {
  PREDICTION_RANGES
} from "../services/predictionEngine.js";

const router = express.Router();

// Submit prediction
router.post(
  "/:id/predictions",
  authenticate,
  authorize("fan"),
  async (req, res) => {

    const matchId = req.params.id;

    const body = req.body ?? {};

const prediction = body.bucket ?? body.prediction;
const overNumber = body.over ?? body.overNumber;
const innings = body.innings;
let cycle = body.cycle;
    if (
      !PREDICTION_RANGES.includes(prediction) ||
      !Number.isInteger(overNumber) ||
      overNumber < 0 ||
       (cycle !== undefined && !Number.isInteger(cycle)) ||
      !Number.isInteger(innings)
    ) {
      return res.status(400).json({
        message: "Invalid prediction details"
      });
    }

    let client;

    try {
      client = await pool.connect();

      await client.query("BEGIN");

      // Lock match to prevent race conditions
      const matchResult = await client.query(
        `SELECT * FROM matches
         WHERE id = $1 FOR UPDATE`,
        [matchId]
      );

      const match = matchResult.rows[0];

      if (!match) {
        await client.query("ROLLBACK");

        return res.status(404).json({
          message: "Match not found"
        });
      }

      cycle = cycle ?? match.cycle;

if (
  cycle !== match.cycle ||
        innings !== match.current_innings ||
        overNumber >= match.total_overs ||
        match.status !== "live"
      ) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message: "Prediction window is closed"
        });
      }

      // Find the next unstarted over
      const statsResult = await client.query(
        `SELECT
           COALESCE(MAX(over_number), -1)::int
             AS last_over,
           COALESCE(SUM(runs + extras), 0)::int
             AS runs,
           COUNT(*) FILTER (WHERE is_legal)::int
             AS legal_balls,
           COUNT(*) FILTER (WHERE is_wicket)::int
             AS wickets
         FROM balls
         WHERE match_id = $1
           AND cycle = $2
           AND innings = $3`,
        [matchId, cycle, innings]
      );

      const stats = statsResult.rows[0];

      const nextOver = stats.last_over + 1;

      let inningsFinished =
        stats.wickets >= 10 ||
        stats.legal_balls >= match.total_overs * 6;

      if (innings === 2) {
        const first = await client.query(
          `SELECT COALESCE(SUM(runs + extras), 0)::int
             AS runs
           FROM balls
           WHERE match_id = $1
             AND cycle = $2
             AND innings = 1`,
          [matchId, cycle]
        );

        if (stats.runs > first.rows[0].runs) {
          inningsFinished = true;
        }
      }

      if (
        inningsFinished ||
        overNumber !== nextOver
      ) {
        await client.query("ROLLBACK");

        return res.status(409).json({
          message: "Predict only the next unstarted over"
        });
      }

      // Save prediction
      const result = await client.query(
        `INSERT INTO predictions (
           user_id,
           match_id,
           cycle,
           innings,
           over_number,
           prediction
         )
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          req.user.id,
          matchId,
          cycle,
          innings,
          overNumber,
          prediction
        ]
      );

      await client.query("COMMIT");

      return res.status(201).json({
        message: "Prediction submitted successfully",
        prediction: result.rows[0]
      });

    } catch (error) {

      if (client) {
        try {
          await client.query("ROLLBACK");
        } catch (rollbackError) {
          console.error(rollbackError.message);
        }
      }

      if (error.code === "23505") {
        return res.status(409).json({
          message: "You have already predicted this over"
        });
      }

      console.error(
        "Prediction error:",
        error.message
      );

      return res.status(500).json({
        message: "Failed to submit prediction"
      });

    } finally {
      if (client) client.release();
    }
  }
);

// Get user's prediction history
router.get(
  "/:id/predictions",
  authenticate,
  async (req, res) => {

    try {
      const result = await pool.query(
        `SELECT *
         FROM predictions
         WHERE match_id = $1
           AND user_id = $2
         ORDER BY created_at DESC
         LIMIT 50`,
        [req.params.id, req.user.id]
      );

      res.json(result.rows);

    } catch (error) {
      console.error(error.message);

      res.status(500).json({
        message: "Failed to fetch predictions"
      });
    }
  }
);

// Get leaderboard
router.get("/:id/leaderboard", async (req, res) => {

  try {
    const result = await pool.query(
      `SELECT
         u.id,
         u.name,
         SUM(p.points)::int AS total_points,
         COUNT(p.id)::int AS total_predictions,
         COUNT(p.id) FILTER (
           WHERE p.points = 10
         )::int AS correct_predictions
       FROM predictions p
       JOIN users u ON p.user_id = u.id
       WHERE p.match_id = $1
         AND p.is_resolved = TRUE
       GROUP BY u.id, u.name
       ORDER BY total_points DESC,
                correct_predictions DESC,
                u.id ASC
       LIMIT 50`,
      [req.params.id]
    );

    res.json(
      result.rows.map((user, index) => ({
        rank: index + 1,
        ...user
      }))
    );

  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      message: "Failed to fetch leaderboard"
    });
  }
});

export default router;
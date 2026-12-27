import express from "express";
import pool from "../db.js";
import {
  calculateOvers,
  calculateRunRate
} from "../services/cricketEngine.js";

const router = express.Router();

// Get all matches
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM matches ORDER BY created_at DESC"
    );

    res.json(result.rows);

  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      message: "Failed to fetch matches"
    });
  }
});

// Get match details and live scoreboard
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT m.*,
        COALESCE(SUM(b.runs + b.extras), 0)::int AS runs,
        COUNT(b.id) FILTER (WHERE b.is_legal)::int AS legal_balls,
        COUNT(b.id) FILTER (WHERE b.is_wicket)::int AS wickets
       FROM matches m
       LEFT JOIN balls b
         ON b.match_id = m.id
         AND b.cycle = m.cycle
         AND b.innings = m.current_innings
       WHERE m.id = $1
       GROUP BY m.id`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    const match = result.rows[0];

    res.json({
      ...match,
      scoreboard: {
        battingTeam:
          match.current_innings === 1
            ? match.team_a
            : match.team_b,

        bowlingTeam:
          match.current_innings === 1
            ? match.team_b
            : match.team_a,

        runs: match.runs,
        wickets: match.wickets,
        legalBalls: match.legal_balls,

        overs: calculateOvers(
          match.legal_balls
        ),

        runRate: calculateRunRate(
          match.runs,
          match.legal_balls
        )
      }
    });

  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      message: "Failed to fetch match details"
    });
  }
});

// Get ball history after a sequence number
router.get("/:id/balls", async (req, res) => {
  try {
    const since = Number(req.query.since ?? 0);

    if (!Number.isSafeInteger(since) || since < 0) {
      return res.status(400).json({
        message: "Invalid sequence number"
      });
    }

    const match = await pool.query(
      "SELECT id FROM matches WHERE id = $1",
      [req.params.id]
    );

    if (match.rows.length === 0) {
      return res.status(404).json({
        message: "Match not found"
      });
    }

    const result = await pool.query(
      `SELECT * FROM balls
       WHERE match_id = $1 AND seq > $2
       ORDER BY seq ASC
       LIMIT 1000`,
      [req.params.id, since]
    );

    res.json(
      result.rows.map(ball => ({
        ...ball,
        type: "ball",
        seq: Number(ball.seq)
      }))
    );

  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      message: "Failed to fetch ball history"
    });
  }
});

export default router;
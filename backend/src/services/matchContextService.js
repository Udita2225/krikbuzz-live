import pool from "../db.js";

import {
  calculateOvers,
  calculateRunRate
} from "./cricketEngine.js";

export async function getMatchContext(matchId) {
  const client = await pool.connect();

  try {
    await client.query(
      "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"
    );

    const matchResult = await client.query(
      `SELECT *
       FROM matches
       WHERE id = $1`,
      [matchId]
    );

    const match = matchResult.rows[0];

    if (!match) {
      await client.query("COMMIT");
      return null;
    }

    const statsResult = await client.query(
      `SELECT
         COALESCE(SUM(runs + extras), 0)::int AS runs,
         COUNT(*) FILTER (
           WHERE is_wicket
         )::int AS wickets,
         COUNT(*) FILTER (
           WHERE is_legal
         )::int AS legal_balls,
         COUNT(*) FILTER (
           WHERE runs = 4
         )::int AS fours,
         COUNT(*) FILTER (
           WHERE runs = 6
         )::int AS sixes,
         COALESCE(SUM(extras), 0)::int AS extras
       FROM balls
       WHERE match_id = $1
         AND cycle = $2
         AND innings = $3`,
      [
        matchId,
        match.cycle,
        match.current_innings
      ]
    );

    const stats = statsResult.rows[0];

    const recentResult = await client.query(
      `SELECT
         seq,
         over_number,
         ball_number,
         batsman,
         bowler,
         runs,
         extras,
         extra_type,
         is_wicket,
         is_legal
       FROM balls
       WHERE match_id = $1
         AND cycle = $2
         AND innings = $3
       ORDER BY seq DESC
       LIMIT 18`,
      [
        matchId,
        match.cycle,
        match.current_innings
      ]
    );

    let target = null;
    let firstInnings = null;

    if (match.current_innings === 2) {
      const firstResult = await client.query(
        `SELECT
           COALESCE(SUM(runs + extras), 0)::int AS runs,
           COUNT(*) FILTER (
             WHERE is_wicket
           )::int AS wickets,
           COUNT(*) FILTER (
             WHERE is_legal
           )::int AS legal_balls
         FROM balls
         WHERE match_id = $1
           AND cycle = $2
           AND innings = 1`,
        [matchId, match.cycle]
      );

      firstInnings = firstResult.rows[0];
      target = firstInnings.runs + 1;
    }

    const ballsRemaining = Math.max(
      0,
      match.total_overs * 6 - stats.legal_balls
    );

    const runsRequired =
      target !== null
        ? Math.max(0, target - stats.runs)
        : null;

    const context = {
      matchId: match.id,
      simulatedMatch: true,
      cycle: match.cycle,
      status: match.status,
      teams: [match.team_a, match.team_b],

      innings: match.current_innings,
      totalOvers: match.total_overs,

      battingTeam:
        match.current_innings === 1
          ? match.team_a
          : match.team_b,

      bowlingTeam:
        match.current_innings === 1
          ? match.team_b
          : match.team_a,

      scoreboard: {
        runs: stats.runs,
        wickets: stats.wickets,
        overs: calculateOvers(stats.legal_balls),
        legalBalls: stats.legal_balls,
        runRate: calculateRunRate(
          stats.runs,
          stats.legal_balls
        ),
        fours: stats.fours,
        sixes: stats.sixes,
        extras: stats.extras
      },

      firstInnings,

      chase: {
        target,
        runsRequired,
        ballsRemaining,

        requiredRunRate:
          target !== null && ballsRemaining > 0
            ? Number(
                (
                  runsRequired * 6 / ballsRemaining
                ).toFixed(2)
              )
            : null
      },

      recentDeliveries:
        recentResult.rows.reverse().map(ball => ({
          ...ball,
          seq: Number(ball.seq)
        })),

      capturedAt: new Date().toISOString()
    };

    await client.query("COMMIT");

    return context;

  } catch (error) {
    await client.query("ROLLBACK");
    throw error;

  } finally {
    client.release();
  }
}
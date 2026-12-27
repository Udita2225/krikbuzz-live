import pool from "../db.js";
import {
  generateDelivery,
  calculateOvers,
  calculateRunRate,
  isInningsComplete
} from "./cricketEngine.js";
import {
  resolvePredictions
} from "./predictionEngine.js";
import {
  fallbackCommentary
} from "./commentaryService.js";
const MATCH_ID = "demo";
const INDIA_PLAYERS = {
  batters: [
    "Rohit Sharma",
    "Virat Kohli",
    "Shubman Gill",
    "Suryakumar Yadav",
    "Rishabh Pant",
    "Hardik Pandya",
    "Ravindra Jadeja",
    "Axar Patel",
    "Kuldeep Yadav",
    "Jasprit Bumrah",
    "Arshdeep Singh"
  ],
  bowlers: [
    "Jasprit Bumrah",
    "Arshdeep Singh",
    "Hardik Pandya",
    "Kuldeep Yadav",
    "Axar Patel"
  ]
};

const AUSTRALIA_PLAYERS = {
  batters: [
    "Travis Head",
    "David Warner",
    "Mitchell Marsh",
    "Glenn Maxwell",
    "Marcus Stoinis",
    "Tim David",
    "Matthew Wade",
    "Pat Cummins",
    "Mitchell Starc",
    "Adam Zampa",
    "Josh Hazlewood"
  ],
  bowlers: [
    "Mitchell Starc",
    "Josh Hazlewood",
    "Pat Cummins",
    "Adam Zampa",
    "Glenn Maxwell"
  ]
};

let timer = null;
let running = false;

async function getInningsStats(client, cycle, innings) {
  const result = await client.query(
    `SELECT
       COALESCE(SUM(runs + extras), 0)::int AS runs,
       COUNT(*) FILTER (WHERE is_legal)::int AS legal_balls,
       COUNT(*) FILTER (WHERE is_wicket)::int AS wickets
     FROM balls
     WHERE match_id = $1
       AND cycle = $2
       AND innings = $3`,
    [MATCH_ID, cycle, innings]
  );

  return result.rows[0];
}

export async function simulateBall() {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const matchResult = await client.query(
      "SELECT * FROM matches WHERE id = $1 FOR UPDATE",
      [MATCH_ID]
    );

    const match = matchResult.rows[0];

    if (!match) {
      throw new Error("Demo match not found");
    }

    let cycle = match.cycle;
    let innings = match.current_innings;

    let stats = await getInningsStats(
      client, cycle, innings
    );

    let target = null;
    let firstInnings = null;

    if (innings === 2) {
      firstInnings = await getInningsStats(
        client, cycle, 1
      );

      target = firstInnings.runs + 1;
    }

    // Move to next innings or restart match
    if (
      isInningsComplete(
        stats.legal_balls,
        stats.wickets,
        match.total_overs,
        stats.runs,
        target
      )
    ) {
      if (innings === 1) {
  firstInnings = { ...stats };
  target = stats.runs + 1;
  innings = 2;
} else {
  cycle++;
  innings = 1;
  target = null;
  firstInnings = null;
}

      stats = {
        runs: 0,
        legal_balls: 0,
        wickets: 0
      };

      await client.query(
        `UPDATE matches
         SET cycle = $1, current_innings = $2
         WHERE id = $3`,
        [cycle, innings, MATCH_ID]
      );
    }

    // Generate a unique increasing sequence number
    const seqResult = await client.query(
      `SELECT COALESCE(MAX(seq), 0) + 1 AS seq
       FROM balls WHERE match_id = $1`,
      [MATCH_ID]
    );

    const seq = Number(seqResult.rows[0].seq);

    const delivery = generateDelivery();

    const overNumber =
      Math.floor(stats.legal_balls / 6);

    const ballNumber =
      (stats.legal_balls % 6) + 1;
const battingSide =
  innings === 1
    ? INDIA_PLAYERS
    : AUSTRALIA_PLAYERS;

const bowlingSide =
  innings === 1
    ? AUSTRALIA_PLAYERS
    : INDIA_PLAYERS;

const batsman =
  battingSide.batters[
    Math.min(stats.wickets, 10)
  ];

const bowler =
  bowlingSide.bowlers[
    overNumber % bowlingSide.bowlers.length
  ];

    const result = await client.query(
      `INSERT INTO balls (
        match_id, seq, cycle, innings,
        over_number, ball_number,
        batsman, bowler, runs, extras,
        extra_type, is_legal, is_wicket
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13
      )
      RETURNING *`,
      [
        MATCH_ID,
        seq,
        cycle,
        innings,
        overNumber,
        ballNumber,
        batsman,
        bowler,
        delivery.runs,
        delivery.extras,
        delivery.extraType,
        delivery.isLegal,
        delivery.isWicket
      ]
    );

    const totalRuns =
      stats.runs + delivery.runs + delivery.extras;

    const legalBalls =
      stats.legal_balls + (delivery.isLegal ? 1 : 0);

    const wickets =
      stats.wickets + (delivery.isWicket ? 1 : 0);
    const overCompleted =
  delivery.isLegal && legalBalls % 6 === 0;

const inningsCompleted = isInningsComplete(
  legalBalls,
  wickets,
  match.total_overs,
  totalRuns,
  target
);

if (overCompleted || inningsCompleted) {
  const resolution = await resolvePredictions(
    client,
    MATCH_ID,
    cycle,
    innings,
    overNumber
  );

  if (resolution.resolvedCount > 0) {
    console.log(
      `[Predictions] Over ${overNumber + 1} | ` +
      `Runs: ${resolution.actualRuns} | ` +
      `Resolved: ${resolution.resolvedCount}`
    );
  }
}

const initialCommentary =
  fallbackCommentary(result.rows[0]);

await client.query(
  `UPDATE balls
   SET commentary = $1
   WHERE match_id = $2
     AND seq = $3`,
  [initialCommentary, MATCH_ID, seq]
);

result.rows[0].commentary = initialCommentary;
    await client.query("COMMIT");

const event = {
  ...result.rows[0],
  type: "ball",
  seq,

  firstInnings: firstInnings
    ? {
        runs: firstInnings.runs,
        wickets: firstInnings.wickets,
        overs: calculateOvers(
          firstInnings.legal_balls
        )
      }
    : null,

  scoreboard: {
    runs: totalRuns,
    wickets,
    legalBalls,
    overs: calculateOvers(legalBalls),
    runRate: calculateRunRate(
      totalRuns, legalBalls
    ),

    target,

    runsRequired:
      target !== null
        ? Math.max(0, target - totalRuns)
        : null,

    ballsRemaining: Math.max(
      0,
      match.total_overs * 6 - legalBalls
    )
  }
};

    console.log(
      `[Ball ${seq}] Cycle ${cycle} | ` +
      `Innings ${innings} | ` +
      `${totalRuns}/${wickets} ` +
      `(${event.scoreboard.overs} overs)`
    );

    return event;

  } catch (error) {
  try {
    await client.query("ROLLBACK");
  } catch (rollbackError) {
    console.error(
      "Rollback failed:",
      rollbackError.message
    );
  }

  throw error;

} finally {
  client.release();
}
}

// Start automatic simulation
let ballHandler = () => {};

export async function triggerSimulation() {
  if (running) {
    return null;
  }

  running = true;

  try {
    const event = await simulateBall();

    await ballHandler(event);

    return event;

  } finally {
    running = false;
  }
}

export function startSimulator(onBall = () => {}) {
  if (timer) return;

  ballHandler = onBall;

  async function tick() {
    try {
      await triggerSimulation();

    } catch (error) {
      console.error(
        "Simulator error:",
        error.message
      );
    }
  }

  timer = setInterval(tick, 2500);

  void tick();

  console.log("Live cricket simulator started");
}

export function stopSimulator() {
  clearInterval(timer);
  timer = null;
}
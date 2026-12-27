import pool from "../db.js";
import { generateAIResponse } from "./aiService.js";

// Generate factual fallback commentary
export function fallbackCommentary(ball) {
  const players = `${ball.bowler} to ${ball.batsman}`;

  if (ball.is_wicket) {
    return `${players}, WICKET!`;
  }

  if (ball.extra_type === "wide") {
    return `${players}, wide ball. ${ball.extras} extra run(s).`;
  }

  if (ball.extra_type === "no-ball") {
    return `${players}, no-ball. ${ball.extras} extra run(s).`;
  }

  if (ball.runs === 6) {
    return `${players}, SIX!`;
  }

  if (ball.runs === 4) {
    return `${players}, FOUR!`;
  }

  if (ball.runs === 0) {
    return `${players}, no run.`;
  }

  return `${players}, ${ball.runs} run(s).`;
}

// Generate AI commentary using only recorded ball data
function getCommentaryOptions(ball) {
  const batsman = ball.batsman;
  const bowler = ball.bowler;

  if (ball.is_wicket) {
    return [
      `WICKET! ${bowler} dismisses ${batsman}.`,
      `${batsman} departs! A wicket for ${bowler}.`,
      `A breakthrough for ${bowler} as ${batsman} is dismissed.`
    ];
  }

  if (ball.extra_type) {
    return [
      fallbackCommentary(ball),
      `${bowler} delivers a ${ball.extra_type}. ${ball.extras} added to the total.`,
      `Extra runs! ${ball.extras} from a ${ball.extra_type} by ${bowler}.`
    ];
  }

  if (ball.runs === 0) {
    return [
      `Dot ball! No runs for ${batsman}.`,
      `${bowler} delivers a dot ball to ${batsman}.`,
      `No addition to the score from that delivery.`
    ];
  }

  if (ball.runs === 6) {
    return [
      `SIX! ${batsman} adds six runs off ${bowler}.`,
      `Maximum! Six runs for ${batsman}.`,
      `${batsman} scores six off ${bowler}'s delivery!`
    ];
  }

  if (ball.runs === 4) {
    return [
      `FOUR! ${batsman} scores four off ${bowler}.`,
      `Four more runs for ${batsman}!`,
      `${batsman} adds four runs from that delivery.`
    ];
  }

  const runs = ball.runs;
  const label = runs === 1 ? "run" : "runs";

  return [
    `${batsman} adds ${runs} ${label} off ${bowler}.`,
    `${runs} ${label} for ${batsman}, keeping the score moving.`,
    `${bowler} to ${batsman}, ${runs} ${label} added.`
  ];
}

export async function generateCommentary(ball) {
  const options = getCommentaryOptions(ball);

  try {
    const response = await generateAIResponse(
      [
        {
          role: "system",
          content: `
You are a cricket commentator.
Select the most engaging commentary from
the supplied verified options.

Return only JSON:
{"choice": 0}

The choice must be 0, 1 or 2.
Do not generate new commentary.
          `
        },
        {
          role: "user",
          content: JSON.stringify({
            delivery: {
              batsman: ball.batsman,
              bowler: ball.bowler,
              runs: ball.runs,
              extras: ball.extras,
              wicket: ball.is_wicket
            },
            options
          })
        }
      ],
      {
        temperature: 0.3,
        maxTokens: 50,
        json: true
      }
    );

    const result = JSON.parse(response);

    if (
      !Number.isInteger(result.choice) ||
      result.choice < 0 ||
      result.choice >= options.length
    ) {
      return fallbackCommentary(ball);
    }

    return options[result.choice];

  } catch (error) {
    if (error.status === 429) {
      cooldownUntil = Date.now() + 60000;

      console.warn(
        "AI rate limit reached. Using fallback commentary."
      );
    } else {
      console.error(
        "AI commentary error:",
        error.message
      );
    }

    return fallbackCommentary(ball);
  }
}

// Generate, persist and return commentary update
export async function enrichBallCommentary(ball) {
  const commentary = await generateCommentary(ball);

  await pool.query(
    `UPDATE balls
     SET commentary = $1
     WHERE match_id = $2
       AND seq = $3`,
    [
      commentary,
      ball.match_id,
      ball.seq
    ]
  );

  return {
    type: "commentary",
    match_id: ball.match_id,
    seq: ball.seq,
    commentary
  };
}
const MAX_CONCURRENT_REQUESTS = 2;
const MAX_REQUESTS_PER_MINUTE = 6;

let activeRequests = 0;
let cooldownUntil = 0;
let requestTimestamps = [];

export function scheduleCommentary(ball, onCommentary) {
  const now = Date.now();

  // Keep only requests from the last 60 seconds
  requestTimestamps = requestTimestamps.filter(
    timestamp => now - timestamp < 60000
  );

  if (
    activeRequests >= MAX_CONCURRENT_REQUESTS ||
    now < cooldownUntil ||
    requestTimestamps.length >= MAX_REQUESTS_PER_MINUTE
  ) {
    return;
  }

  requestTimestamps.push(now);
  activeRequests++;

  void (async () => {
    try {
      const event = await enrichBallCommentary(ball);

      onCommentary(event);

      console.log(
        `[Commentary ${ball.seq}] ${event.commentary}`
      );

    } catch (error) {
      console.error(
        "Commentary processing error:",
        error.message
      );

      cooldownUntil = Date.now() + 10000;

    } finally {
      activeRequests--;
    }
  })();
}
import pool from "../db.js";
import { generateAIResponse } from "./aiService.js";

const commentaryCache = new Map();
const pendingTypes = new Set();

const MAX_REQUESTS_PER_MINUTE = 2;
const MAX_REQUESTS_PER_DAY = 20;
const CACHE_TTL = 24 * 60 * 60 * 1000;

let requestTimestamps = [];
let cooldownUntil = 0;

// Identify the delivery category
function getDeliveryType(ball) {
  if (ball.is_wicket) return "wicket";

  if (ball.extra_type) {
    return ball.extra_type;
  }

  return `runs-${ball.runs}`;
}

// Factual commentary requiring no AI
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

// Verified commentary options
function getCommentaryOptions(ball) {
  const batsman = ball.batsman;
  const bowler = ball.bowler;

  if (ball.is_wicket) {
    return [
      `WICKET! ${batsman} is dismissed.`,
      `${batsman} departs!`,
      `A breakthrough! ${batsman} loses his wicket.`
    ];
  }

  if (ball.extra_type) {
    return [
      fallbackCommentary(ball),
      `${bowler} delivers a ${ball.extra_type}. ${ball.extras} added to the total.`,
      `Extra runs! ${ball.extras} from a ${ball.extra_type}.`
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

function getCachedChoice(type) {
  const cached = commentaryCache.get(type);

  if (!cached) return null;

  if (Date.now() - cached.createdAt >= CACHE_TTL) {
    commentaryCache.delete(type);
    return null;
  }

  return cached.choice;
}

export async function generateCommentary(ball) {
  const type = getDeliveryType(ball);
  const options = getCommentaryOptions(ball);

  const cachedChoice = getCachedChoice(type);

  if (cachedChoice !== null) {
    return options[cachedChoice];
  }

  const now = Date.now();

  requestTimestamps = requestTimestamps.filter(
    timestamp => now - timestamp < CACHE_TTL
  );

  const recentRequests = requestTimestamps.filter(
    timestamp => now - timestamp < 60000
  );

  if (
    now < cooldownUntil ||
    pendingTypes.has(type) ||
    pendingTypes.size >= 1 ||
    recentRequests.length >= MAX_REQUESTS_PER_MINUTE ||
    requestTimestamps.length >= MAX_REQUESTS_PER_DAY
  ) {
    return fallbackCommentary(ball);
  }

  pendingTypes.add(type);
  requestTimestamps.push(now);

  try {
    const response = await generateAIResponse(
      [
        {
          role: "system",
          content: `
You are a cricket commentator.

Choose the most engaging factual commentary
from the supplied verified options.

Return only JSON:
{"choice": 0}

The choice must be 0, 1 or 2.
Do not generate additional commentary.
          `
        },
        {
          role: "user",
          content: JSON.stringify({
            deliveryType: type,
            options
          })
        }
      ],
      {
        model:
          process.env.GROQ_COMMENTARY_MODEL ||
          process.env.GROQ_MODEL ||
          "openai/gpt-oss-20b",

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

    commentaryCache.set(type, {
      choice: result.choice,
      createdAt: Date.now()
    });

    console.log(
      `[AI Cache] Learned commentary style: ${type}`
    );

    return options[result.choice];

  } catch (error) {
    cooldownUntil =
      Date.now() +
      (error.status === 429 ? 60000 : 10000);

    console.warn(
      "[AI Commentary] Using factual fallback."
    );

    return fallbackCommentary(ball);

  } finally {
    pendingTypes.delete(type);
  }
}

export async function enrichBallCommentary(ball) {
  const commentary = await generateCommentary(ball);

  if (commentary === ball.commentary) {
    return null;
  }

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

export function scheduleCommentary(
  ball,
  onCommentary
) {
  void (async () => {
    try {
      const event = await enrichBallCommentary(ball);

      if (event) {
        onCommentary(event);
      }

    } catch (error) {
      console.error(
        "Commentary processing error:",
        error.message
      );
    }
  })();
}
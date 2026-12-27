import WebSocket from "ws";
import assert from "node:assert/strict";

const CLIENT_COUNT = 50;
const REQUIRED_EVENTS = 5;
const MAX_LATENCY_MS = 1000;
const TIMEOUT_MS = 45000;

const API_URL =
  process.env.TEST_API_URL ||
  "http://localhost:5000";

const WS_URL =
  process.env.TEST_WS_URL ||
  "ws://localhost:5000";

const clients = [];
const connected = new Set();
const readyClients = new Set();
const deliveries = new Map();
const lastSequences = new Map();
const completedEvents = new Set();

let maxLatency = 0;
let maxSpread = 0;
let testing = false;
let finished = false;
let timeout;

function cleanup() {
  clearTimeout(timeout);

  for (const socket of clients) {
    socket.close();
  }
}

function fail(error) {
  if (finished) return;

  finished = true;

  console.error("\nLOAD TEST FAILED");
  console.error(error.message);

  process.exitCode = 1;
  cleanup();
}

function pass() {
  if (finished) return;

  finished = true;

  console.log("\n========== TEST RESULTS ==========");

  console.table({
    "Connected clients": connected.size,
    "Verified ball events": completedEvents.size,
    "Verified deliveries":
      completedEvents.size * CLIENT_COUNT,
    "Maximum event latency":
      `${maxLatency} ms`,
    "Maximum delivery spread":
      `${maxSpread} ms`,
    "Allowed latency":
      `${MAX_LATENCY_MS} ms`,
    "Result": "PASS"
  });

  cleanup();
}

async function run() {
  console.log("Starting WebSocket load test...");

  const response = await fetch(
  `${API_URL}/api/matches/demo`
);

assert.ok(
  response.ok,
  "Unable to fetch match details"
);

const match = await response.json();
const baseline = Number(match.latestSequence);

assert.ok(
  Number.isSafeInteger(baseline) && baseline >= 0,
  "Invalid latest sequence"
);

console.log(`Starting sequence: ${baseline}`);

  // Ignore historical deliveries created
  // before all clients are connected.
  let startTime = Infinity;

  timeout = setTimeout(() => {
    fail(
      new Error(
        `Timeout: ${connected.size} clients connected, ` +
        `${completedEvents.size} events verified`
      )
    );
  }, TIMEOUT_MS);

  for (let i = 0; i < CLIENT_COUNT; i++) {
    const clientId = i + 1;

    lastSequences.set(clientId, baseline);

const socket = new WebSocket(
  `${WS_URL}/ws?matchId=demo&since=${baseline}`
);

    clients.push(socket);

    socket.on("open", () => {
  connected.add(clientId);

  if (connected.size === CLIENT_COUNT) {
    console.log(
      `All ${CLIENT_COUNT} clients connected.`
    );
  }
});

    socket.on("message", raw => {
      if (finished) return;

      try {
       const event = JSON.parse(raw.toString());

if (event.type === "ready") {
  readyClients.add(clientId);

  if (
    readyClients.size === CLIENT_COUNT &&
    !testing
  ) {
    console.log(
      `All ${CLIENT_COUNT} clients completed replay.`
    );

    startTime = Date.now();
    testing = true;
  }

  return;
}

if (event.type !== "ball") return;

        const seq = Number(event.seq);
        const previous = lastSequences.get(clientId);

        if (previous !== undefined) {
          assert.equal(
            seq,
            previous + 1,
            `Client ${clientId}: sequence gap or duplicate`
          );
        }

        lastSequences.set(clientId, seq);

        if (!testing) return;

        const broadcastAt = event.broadcastAt;

// Historical replay events do not have
// a live broadcast timestamp.
assert.ok(
  Number.isFinite(broadcastAt),
  `Ball ${seq} is missing its broadcast timestamp`
);

if (broadcastAt < startTime) return;

        const receivedAt = Date.now();

        if (!deliveries.has(seq)) {
          deliveries.set(seq, new Map());
        }

        const recipients = deliveries.get(seq);

        recipients.set(clientId, receivedAt);

        if (
          recipients.size === CLIENT_COUNT &&
          !completedEvents.has(seq)
        ) {
          const timestamps = [
            ...recipients.values()
          ];

         const latency =
  Math.max(...timestamps) - broadcastAt;

assert.ok(
  latency >= 0,
  "Invalid latency: clock synchronization issue"
);

          const spread =
            Math.max(...timestamps) -
            Math.min(...timestamps);

          maxLatency = Math.max(
            maxLatency,
            latency
          );

          maxSpread = Math.max(
            maxSpread,
            spread
          );

          console.log(
            `Ball ${seq}: ` +
            `${recipients.size}/${CLIENT_COUNT} clients | ` +
            `Latency: ${latency}ms | ` +
            `Spread: ${spread}ms`
          );

          assert.ok(
            latency <= MAX_LATENCY_MS,
            `Ball ${seq} exceeded latency limit`
          );

          completedEvents.add(seq);

          if (
            completedEvents.size >= REQUIRED_EVENTS
          ) {
            // Ensure no earlier observed event
            // is missing recipients.
            for (const [earlierSeq, received] of deliveries) {
              if (earlierSeq <= seq) {
                assert.equal(
                  received.size,
                  CLIENT_COUNT,
                  `Ball ${earlierSeq} missed clients`
                );
              }
            }

            pass();
          }
        }
      } catch (error) {
        fail(error);
      }
    });

    socket.on("error", error => {
      fail(error);
    });

    socket.on("close", () => {
      if (!finished) {
        fail(
          new Error(
            `Client ${clientId} disconnected unexpectedly`
          )
        );
      }
    });
  }
}

run().catch(fail);
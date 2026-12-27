import { WebSocketServer, WebSocket } from "ws";
import pool from "../db.js";

let wss;

export function initializeWebSocket(server) {
  wss = new WebSocketServer({
    server,
    path: "/ws"
  });

  wss.on("connection", async (socket, request) => {
    socket.on("error", error => {
      console.error("Socket error:", error.message);
    });

    const url = new URL(
      request.url,
      "http://localhost"
    );

    const matchId =
      url.searchParams.get("matchId") || "demo";

    const since = Number(
      url.searchParams.get("since") ?? 0
    );

    if (!Number.isSafeInteger(since) || since < 0) {
      socket.close(1008, "Invalid sequence number");
      return;
    }

    socket.matchId = matchId;
    socket.replaying = true;
    socket.pendingEvents = [];
    socket.pendingCommentary = [];
    socket.lastSeq = since;

    console.log(
      `Client connected: ${matchId}, since=${since}`
    );

    try {
      const match = await pool.query(
        "SELECT id FROM matches WHERE id = $1",
        [matchId]
      );

      if (match.rows.length === 0) {
        socket.close(1008, "Match not found");
        return;
      }

      // Capture the replay boundary
      const latest = await pool.query(
        `SELECT COALESCE(MAX(seq), 0) AS seq
         FROM balls WHERE match_id = $1`,
        [matchId]
      );

      const replayUntil = Number(latest.rows[0].seq);

      // Replay missed deliveries in batches
      while (
        socket.lastSeq < replayUntil &&
        socket.readyState === WebSocket.OPEN
      ) {
        const result = await pool.query(
          `SELECT * FROM balls
           WHERE match_id = $1
             AND seq > $2
             AND seq <= $3
           ORDER BY seq ASC
           LIMIT 500`,
          [matchId, socket.lastSeq, replayUntil]
        );

        if (result.rows.length === 0) break;

        for (const ball of result.rows) {
          if (socket.readyState !== WebSocket.OPEN) {
            return;
          }

          const event = {
            ...ball,
            type: "ball",
            seq: Number(ball.seq)
          };

          socket.send(JSON.stringify(event));
          socket.lastSeq = event.seq;
        }
      }

      // Deliver balls generated during replay
      socket.pendingEvents.sort(
        (a, b) => a.seq - b.seq
      );

      for (const event of socket.pendingEvents) {
        if (socket.readyState !== WebSocket.OPEN) {
          return;
        }

        if (event.seq > socket.lastSeq) {
          socket.send(JSON.stringify(event));
          socket.lastSeq = event.seq;
        }
      }

      socket.pendingEvents = [];
      for (const event of socket.pendingCommentary) {
  if (socket.readyState !== WebSocket.OPEN) {
    return;
  }

  socket.send(JSON.stringify(event));
}

socket.pendingCommentary = [];
      socket.replaying = false;
      socket.send(JSON.stringify({
  type: "ready",
  matchId,
  latestSequence: socket.lastSeq
}));

      console.log(
        `Replay completed at seq ${socket.lastSeq}`
      );

    } catch (error) {
      console.error("Replay error:", error.message);
      socket.close(1011, "Replay failed");
    }

    socket.on("close", () => {
      console.log("WebSocket client disconnected");
    });
  });

  console.log("WebSocket server initialized");

  return wss;
}

// Broadcast new ball to connected clients
export function broadcastBall(event) {
  if (!wss) return;

  event = {
    ...event,
    broadcastAt: Date.now()
  };

  const payload = JSON.stringify(event);

  for (const socket of wss.clients) {
    if (
      socket.readyState !== WebSocket.OPEN ||
      socket.matchId !== event.match_id
    ) {
      continue;
    }

    if (socket.replaying) {
      socket.pendingEvents.push(event);
      continue;
    }

    if (event.seq > socket.lastSeq) {
      socket.send(payload);
      socket.lastSeq = event.seq;
    }
  }
}

// Broadcast AI commentary updates
export function broadcastCommentary(event) {
  if (!wss) return;

  const payload = JSON.stringify(event);

  for (const socket of wss.clients) {
    if (
      socket.readyState !== WebSocket.OPEN ||
      socket.matchId !== event.match_id
    ) {
      continue;
    }

    if (socket.replaying) {
      socket.pendingCommentary.push(event);
      continue;
    }

    socket.send(payload);
  }
}
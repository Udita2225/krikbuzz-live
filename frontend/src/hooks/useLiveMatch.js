import { useState, useEffect, useRef } from "react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const WS_URL =
  import.meta.env.VITE_WS_URL || "ws://localhost:5000";

const HISTORY_LIMIT = 50;

export default function useLiveMatch(matchId = "demo") {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [connection, setConnection] = useState("connecting");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const lastSeq = useRef(0);
  const scoreboardSeq = useRef(0);

  useEffect(() => {
    let socket;
    let reconnectTimer;
    let active = true;
    let initialized = false;
    let retryDelay = 1000;

    lastSeq.current = 0;
    scoreboardSeq.current = 0;

    setBalls([]);
    setMatch(null);
    setLoading(true);
    setError(null);
    setConnection("connecting");

    async function fetchMatch() {
      const response = await fetch(
        `${API_URL}/api/matches/${encodeURIComponent(matchId)}`
      );

      if (!response.ok) {
        throw new Error("Unable to fetch match");
      }

      const data = await response.json();

      if (!active) return null;

      const sequence = Number(data.latestSequence);

      if (!Number.isSafeInteger(sequence) || sequence < 0) {
        throw new Error("Invalid match sequence");
      }

      // Prevent stale REST responses from
      // overwriting newer live scoreboard data.
      if (sequence >= scoreboardSeq.current) {
        scoreboardSeq.current = sequence;
        setMatch(data);
      }

      setError(null);
      setLoading(false);

      return data;
    }

    function scheduleReconnect() {
      if (!active) return;

      clearTimeout(reconnectTimer);

      setConnection("reconnecting");

      reconnectTimer = setTimeout(
        () => {
          if (initialized) {
            connect();
          } else {
            initialize();
          }
        },
        retryDelay
      );

      retryDelay = Math.min(retryDelay * 2, 10000);
    }

    function connect() {
      if (!active) return;

      setConnection("connecting");

      socket = new WebSocket(
        `${WS_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeq.current}`
      );

      socket.onmessage = event => {
        if (!active) return;

        let ball;

        try {
          ball = JSON.parse(event.data);
        } catch {
          console.error("Invalid WebSocket message");
          return;
        }

        // Server has finished replaying missed balls.
        if (ball.type === "ready") {
          setConnection("connected");
          retryDelay = 1000;

          fetchMatch().catch(err => {
            if (active) setError(err.message);
          });

          return;
        }

        // Apply asynchronous AI commentary.
        if (ball.type === "commentary") {
          setBalls(previous =>
            previous.map(existing =>
              existing.seq === ball.seq
                ? {
                    ...existing,
                    commentary: ball.commentary
                  }
                : existing
            )
          );

          return;
        }

        if (ball.type !== "ball") return;

        const sequence = Number(ball.seq);

        // Ignore duplicate deliveries.
        if (sequence <= lastSeq.current) return;

        // Reconnect if a sequence gap is detected.
        if (sequence !== lastSeq.current + 1) {
          console.warn("Sequence gap detected");

          socket.close();
          return;
        }

        lastSeq.current = sequence;

        setBalls(previous =>
          [...previous, ball].slice(-HISTORY_LIMIT)
        );

        // Historical replay must not overwrite
        // a more recent scoreboard snapshot.
        if (
          ball.scoreboard &&
          sequence > scoreboardSeq.current
        ) {
          scoreboardSeq.current = sequence;

          setMatch(previous => {
            if (!previous) return previous;

            return {
              ...previous,
              latestSequence: sequence,
              cycle: ball.cycle,
              current_innings: ball.innings,
              firstInnings: ball.firstInnings,
              scoreboard: {
                ...ball.scoreboard,
                battingTeam:
                  ball.innings === 1
                    ? previous.team_a
                    : previous.team_b,
                bowlingTeam:
                  ball.innings === 1
                    ? previous.team_b
                    : previous.team_a
              }
            };
          });
        }
      };

      socket.onerror = () => {
        if (active) setConnection("disconnected");
      };

      socket.onclose = () => {
        if (!active) return;

        scheduleReconnect();
      };
    }

    async function initialize() {
      try {
        const data = await fetchMatch();

        if (!active || !data) return;

        // Load only the latest 50 historical balls
        // when visiting the dashboard for the first time.
        lastSeq.current = Math.max(
          0,
          Number(data.latestSequence) - HISTORY_LIMIT
        );

        initialized = true;

        connect();

      } catch (err) {
        if (!active) return;

        setError(err.message);
        setLoading(false);

        scheduleReconnect();
      }
    }

    initialize();

    return () => {
      active = false;
      clearTimeout(reconnectTimer);

      if (socket) socket.close();
    };
  }, [matchId]);

  return {
    match,
    balls,
    connection,
    loading,
    error
  };
}
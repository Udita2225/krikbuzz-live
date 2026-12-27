import { useState, useEffect, useRef } from "react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const WS_URL =
  import.meta.env.VITE_WS_URL || "ws://localhost:5000";

export default function useLiveMatch(matchId = "demo") {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [connection, setConnection] = useState("connecting");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const lastSeq = useRef(0);

  useEffect(() => {
    let socket;
    let reconnectTimer;
    let active = true;
    let retryDelay = 1000;

    lastSeq.current = 0;
    setBalls([]);
    setMatch(null);
    setLoading(true);
    setError(null);

    async function fetchMatch() {
      try {
        const response = await fetch(
          `${API_URL}/api/matches/${matchId}`
        );

        if (!response.ok) {
          throw new Error("Unable to fetch match");
        }

        const data = await response.json();

        if (active) {
          setMatch(data);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    function connect() {
      if (!active) return;

      setConnection("connecting");

      socket = new WebSocket(
        `${WS_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeq.current}`
      );

      socket.onopen = () => {
        if (!active) return;

        setConnection("connected");
        retryDelay = 1000;
        fetchMatch();
      };

      socket.onmessage = (event) => {
        if (!active) return;

        let ball;

        try {
          ball = JSON.parse(event.data);
        } catch {
          console.error("Invalid WebSocket message");
          return;
        }

        // Handle AI commentary updates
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

        // Handle normal ball events
        if (ball.type !== "ball") return;

        // Prevent duplicate deliveries
        if (ball.seq <= lastSeq.current) return;

        lastSeq.current = ball.seq;

        setBalls(previous =>
          [...previous, ball].slice(-50)
        );

        // Update live scoreboard
        if (ball.scoreboard) {
          setMatch(previous => {
            if (!previous) return previous;

            return {
              ...previous,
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

        setConnection("reconnecting");

        reconnectTimer = setTimeout(
          connect,
          retryDelay
        );

        retryDelay = Math.min(retryDelay * 2, 10000);
      };
    }

    fetchMatch();
    connect();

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
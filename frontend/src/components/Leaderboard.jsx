import { useEffect, useState } from "react";
import { Trophy, LoaderCircle } from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function Leaderboard({
  matchId = "demo",
  user
}) {
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchLeaderboard() {
      try {
        const response = await fetch(
          `${API_URL}/api/matches/${matchId}/leaderboard`
        );

        if (!response.ok) {
          throw new Error("Unable to load leaderboard");
        }

        const data = await response.json();

        if (active) {
          setLeaders(data);
          setError("");
        }
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchLeaderboard();

    const timer = setInterval(fetchLeaderboard, 3000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [matchId]);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">

      <Trophy className="text-amber-400" />

      <h3 className="mt-3 text-lg font-semibold">
        Leaderboard
      </h3>

      <p className="mt-1 text-sm text-slate-400">
        Compete with other cricket fans.
      </p>

      {loading && (
        <div className="flex justify-center py-8">
          <LoaderCircle className="animate-spin text-amber-400" />
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-400">
          {error}
        </p>
      )}

      {!loading && !error && leaders.length === 0 && (
        <div className="mt-4 rounded-xl bg-slate-800/50 py-8 text-center">
          <Trophy className="mx-auto mb-2 h-8 w-8 text-slate-600" />

          <p className="text-sm text-slate-400">
            No rankings yet
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Make a prediction to join the leaderboard!
          </p>
        </div>
      )}

      {leaders.length > 0 && (
        <div className="mt-4 max-h-80 space-y-2 overflow-y-auto">

          {leaders.map(leader => (
            <div
              key={leader.id}
              className={`flex items-center gap-3 rounded-xl border p-3
                ${
                  leader.id === user?.id
                    ? "border-emerald-500/50 bg-emerald-500/10"
                    : "border-slate-800 bg-slate-800/50"
                }`}
            >
              <span className="w-8 shrink-0 text-center font-bold">
                {leader.rank === 1
                  ? "🥇"
                  : leader.rank === 2
                    ? "🥈"
                    : leader.rank === 3
                      ? "🥉"
                      : `#${leader.rank}`}
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {leader.name}

                  {leader.id === user?.id && (
                    <span className="ml-2 text-xs text-emerald-400">
                      You
                    </span>
                  )}
                </p>

                <p className="text-xs text-slate-400">
                  {leader.correct_predictions} correct
                  {" · "}
                  {leader.total_predictions} predictions
                </p>
              </div>

              <div className="shrink-0 text-right">
                <p className="font-bold text-amber-400">
                  {leader.total_points}
                </p>

                <p className="text-xs text-slate-500">
                  Points
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
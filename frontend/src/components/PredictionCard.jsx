import { useEffect, useState } from "react";
import { Target, LoaderCircle } from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000";

const ranges = ["0-5", "6-10", "11+"];

export default function PredictionCard({
  match,
  balls,
  auth,
  onLogin
}) {
  const [selected, setSelected] = useState("");
  const [predictions, setPredictions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const cycle = match?.cycle;
  const innings = match?.current_innings;

  const currentBalls = balls.filter(
    ball =>
      ball.cycle === cycle &&
      ball.innings === innings
  );

  const nextOver =
    currentBalls.length > 0
      ? currentBalls[currentBalls.length - 1].over_number + 1
      : Math.ceil((match?.scoreboard?.legalBalls || 0) / 6);

  const existingPrediction = predictions.find(
    p =>
      p.cycle === cycle &&
      p.innings === innings &&
      p.over_number === nextOver
  );

  const closed =
    !match ||
    nextOver >= match.total_overs ||
    match.scoreboard?.wickets >= 10 ||
    match.scoreboard?.runsRequired === 0;

  useEffect(() => {
    if (!auth.token || !match?.id) return;

    let active = true;

    async function fetchPredictions() {
      try {
        const response = await fetch(
          `${API_URL}/api/matches/${match.id}/predictions`,
          {
            headers: {
              Authorization: `Bearer ${auth.token}`
            }
          }
        );

        if (!response.ok) return;

        const data = await response.json();

        if (active) setPredictions(data);
      } catch (err) {
        console.error(err.message);
      }
    }

    fetchPredictions();

    const timer = setInterval(fetchPredictions, 3000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [auth.token, match?.id]);

  async function submitPrediction() {
    if (!auth.user) {
      onLogin();
      return;
    }

    if (!selected || closed || existingPrediction) return;

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(
        `${API_URL}/api/matches/${match.id}/predictions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${auth.token}`
          },
          body: JSON.stringify({
            prediction: selected,
            overNumber: nextOver,
            cycle,
            innings
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      setPredictions(previous => [
        data.prediction,
        ...previous
      ]);

      setMessage("Prediction submitted successfully!");
      setSelected("");

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  const latestResult = auth.user
    ? predictions.find(p => p.is_resolved)
    : null;

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">

      <Target className="text-emerald-400" />

      <h3 className="mt-3 text-lg font-semibold">
        Predict Next Over
      </h3>

      <p className="mt-1 text-sm text-slate-400">
        {closed
          ? "Waiting for the next innings..."
          : `How many runs will be scored in over ${nextOver + 1}?`}
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2">
        {ranges.map(range => (
          <button
            key={range}
            type="button"
            aria-pressed={selected === range}
            disabled={
              closed ||
              loading ||
              Boolean(auth.user && existingPrediction)
            }
            onClick={() => {
              setSelected(range);
              setMessage("");
              setError("");
            }}
            className={`rounded-xl border p-3 transition-colors
              ${
                selected === range ||
                (auth.user &&
                  existingPrediction?.prediction === range)
                  ? "border-emerald-500 bg-emerald-500/20 text-emerald-400"
                  : "border-slate-700 bg-slate-800 hover:border-emerald-500"
              }
              disabled:cursor-not-allowed disabled:opacity-60`}
          >
            <span className="block text-lg font-bold">
              {range}
            </span>

            <span className="text-xs text-slate-400">
              Runs
            </span>
          </button>
        ))}
      </div>

      <button
        onClick={submitPrediction}
        disabled={
          loading ||
          closed ||
          (Boolean(auth.user) &&
            (!selected || Boolean(existingPrediction)))
        }
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading && (
          <LoaderCircle className="h-4 w-4 animate-spin" />
        )}

        {!auth.user
          ? "Login to Predict"
          : existingPrediction
            ? "Prediction Locked"
            : "Submit Prediction"}
      </button>

      {error && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {error}
        </p>
      )}

      {message && existingPrediction &&(
        <p role="status" className="mt-3 text-sm text-emerald-400">
          {message}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-800 pt-4 text-xs">
        <span className="text-emerald-400">
          Exact: +10 pts
        </span>

        <span className="text-amber-400">
          Adjacent: +3 pts
        </span>

        <span className="text-slate-400">
          Incorrect: 0 pts
        </span>
      </div>

      {latestResult && (
        <div className="mt-4 rounded-lg bg-slate-800 p-3">
          <p className="text-xs text-slate-400">
            Latest prediction result
          </p>

          <p className="mt-1 text-sm">
            Over {latestResult.over_number + 1}
            {" · "}
            {latestResult.prediction} runs
            {" · "}

            <span className="font-bold text-emerald-400">
              +{latestResult.points} pts
            </span>
          </p>
        </div>
      )}
    </section>
  );
}
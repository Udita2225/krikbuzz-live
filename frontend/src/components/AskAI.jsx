import { useState } from "react";
import {
  Sparkles,
  Send,
  LoaderCircle,
  Database,
  AlertCircle
} from "lucide-react";

const API_URL =
  import.meta.env.VITE_API_URL ||
  "http://localhost:5000";

const suggestedQuestions = [
  "What is the current score?",
  "What is the current run rate?",
  "What happened in the last over?",
  "How many runs are needed to win?"
];

export default function AskAI({ matchId = "demo" }) {
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastQuestion, setLastQuestion] = useState("");

  async function askQuestion(value) {
    const cleanQuestion = value.trim();

    if (!cleanQuestion || loading) return;

    setLoading(true);
    setError("");
    setResponse(null);
    setLastQuestion(cleanQuestion);

    try {
      const result = await fetch(
        `${API_URL}/api/matches/${matchId}/ask`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            question: cleanQuestion
          })
        }
      );

      const data = await result.json();

      if (!result.ok) {
        throw new Error(
          data.message || "Unable to get an answer."
        );
      }

      setResponse(data);
      setQuestion("");

    } catch (err) {
      setError(err.message);

    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    askQuestion(question);
  }

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">

      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-purple-500/10 p-3">
          <Sparkles
            className="text-purple-400"
            size={22}
          />
        </div>

        <div>
          <h3 className="text-lg font-semibold">
            Ask AI
          </h3>

          <p className="text-xs text-slate-400">
            Your intelligent cricket companion
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 text-xs text-emerald-400">
        <Database size={14} />
        Grounded in live match data
      </div>

      <div className="mt-4">
        <p className="mb-2 text-xs text-slate-400">
          Suggested questions
        </p>

        <div className="flex flex-wrap gap-2">
          {suggestedQuestions.map(item => (
            <button
              key={item}
              type="button"
              disabled={loading}
              onClick={() => askQuestion(item)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300 transition hover:border-purple-500 hover:text-purple-300 disabled:opacity-50"
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div
        className="mt-4"
        aria-live="polite"
      >
        {loading && (
          <div className="flex items-center gap-2 rounded-xl bg-slate-800 p-4 text-sm text-purple-300">
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
            Analysing live match data...
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400"
          >
            <AlertCircle
              size={18}
              className="shrink-0"
            />
            {error}
          </div>
        )}

        {response && (
          <div className="space-y-3">

            <div className="ml-6 rounded-xl bg-purple-500/10 p-3 text-sm text-purple-200">
              {lastQuestion}
            </div>

            <div className="rounded-xl border border-slate-700 bg-slate-800 p-4">

              <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-purple-400">
                <Sparkles size={14} />

{response.mode === "database"
  ? "Verified Match Answer"
  : response.mode === "fallback"
    ? "AI Temporarily Unavailable"
    : "Krikbuzz AI"}
              </div>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {response.answer}
              </p>

              {response.source && (
                <div className="mt-3 border-t border-slate-700 pt-3">

                  <p className="flex items-center gap-1 text-xs text-emerald-400">
                    <Database size={12} />
                    Match data source
                  </p>

                  <p className="mt-1 text-xs text-slate-400">
                    Cycle {response.source.cycle}
                    {" · "}
                    Innings {response.source.innings}
                    {" · "}
                    Ball #{response.source.latestSequence}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Snapshot:{" "}
                    {new Date(
                      response.source.capturedAt
                    ).toLocaleTimeString()}
                  </p>

                </div>
              )}

            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-4"
      >
        <div className="flex gap-2">
          <input
            type="text"
            aria-label="Ask a cricket question"
            placeholder="Ask about this match..."
            value={question}
            maxLength={300}
            disabled={loading}
            onChange={event =>
              setQuestion(event.target.value)
            }
            className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-purple-500"
          />

          <button
            type="submit"
            aria-label="Send question"
            disabled={loading || !question.trim()}
            className="rounded-xl bg-purple-600 px-4 text-white transition hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? (
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
            ) : (
              <Send size={18} />
            )}
          </button>
        </div>

        <div className="mt-2 flex justify-between gap-2 text-[10px] text-slate-500">
          <span>AI answers use simulated match data.</span>
          <span>{question.length}/300</span>
        </div>
      </form>

    </section>
  );
}
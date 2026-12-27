import {
  Activity,
  Radio,
  Wifi,
  WifiOff,
  Trophy,
  Target,
  MessageCircle,
  Sparkles,
  LoaderCircle,
  LogIn,
  LogOut,
  UserRound
} from "lucide-react";

import useLiveMatch from "./hooks/useLiveMatch";
import { useState } from "react";
import useAuth from "./hooks/useAuth";
import AuthModal from "./components/AuthModal";
function getBallLabel(ball) {
  if (ball.is_wicket) return "W";
  if (ball.extra_type === "wide") return "Wd";
  if (ball.extra_type === "no-ball") return "Nb";

  return ball.runs + ball.extras;
}

function BallBadge({ ball }) {
  const label = getBallLabel(ball);

  let color = "bg-slate-700 text-slate-200";

  if (ball.is_wicket) {
    color = "bg-red-500/20 text-red-400";
  } else if (ball.runs === 4 || ball.runs === 6) {
    color = "bg-emerald-500/20 text-emerald-400";
  } else if (!ball.is_legal) {
    color = "bg-amber-500/20 text-amber-400";
  }

  return (
    <span
      className={`flex h-10 w-10 shrink-0 items-center
        justify-center rounded-full font-bold ${color}`}
    >
      {label}
    </span>
  );
}

function App() {
  const {
    match,
    balls,
    connection,
    loading,
    error
  } = useLiveMatch("demo");
 const auth = useAuth();

const [showAuth, setShowAuth] = useState(false);
  const score = match?.scoreboard;
  const requiredRunRate =
  score?.target != null &&
  score?.ballsRemaining > 0
    ? (
        (score.runsRequired * 6) /
        score.ballsRemaining
      ).toFixed(2)
    : "—";

  const currentBalls = balls.filter(
    ball =>
      ball.cycle === match?.cycle &&
      ball.innings === match?.current_innings
  );

  const connected = connection === "connected";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">

      {/* Navigation */}
      <header className="sticky top-0 z-10 border-b
  border-slate-800 bg-slate-950/95 backdrop-blur">

  <div className="mx-auto flex max-w-6xl
    items-center justify-between gap-3 px-4 py-4">

    {/* Logo */}
    <div className="flex items-center gap-2 sm:gap-3">
      <Activity className="shrink-0 text-emerald-400" />

      <h1 className="text-base font-bold
        text-emerald-400 sm:text-2xl">
        Krikbuzz Live
      </h1>
    </div>

    {/* Right side of header */}
    <div className="flex shrink-0 items-center gap-3">

      {/* Connection status */}
      <div className={`flex items-center gap-2 text-xs
        sm:text-sm ${
          connected
            ? "text-emerald-400"
            : "text-amber-400"
        }`}>

        {connected
          ? <Wifi size={16} />
          : <WifiOff size={16} />}

        <span role="status" className="sr-only sm:not-sr-only">
          {connected ? "Connected" : connection}
        </span>
      </div>

      {/* Authentication */}
      {auth.user ? (
        <>
          <div className="hidden items-center gap-2 sm:flex">
            <UserRound
              size={18}
              className="text-emerald-400"
            />

            <span className="max-w-32 truncate text-sm font-medium">
              {auth.user.name}
            </span>
          </div>

          <button
            onClick={auth.logout}
            aria-label="Logout"
            className="flex items-center gap-2 rounded-lg
            border border-slate-700 px-3 py-2
            text-sm text-slate-300 hover:bg-slate-800"
          >
            <LogOut size={16} />

            <span className="hidden sm:inline">
              Logout
            </span>
          </button>
        </>
      ) : (
        <button
          onClick={() => setShowAuth(true)}
          className="flex items-center gap-2 rounded-lg
          bg-emerald-500 px-3 py-2 text-sm
          font-semibold text-slate-950
          hover:bg-emerald-400"
        >
          <LogIn size={16} />
          Login
        </button>
      )}

    </div>
  </div>
</header>

      <main className="mx-auto max-w-6xl space-y-6
        px-4 py-6">

        <div>
          <p className="text-xs font-semibold uppercase
            tracking-widest text-emerald-400">
            Match Centre
          </p>

          <h2 className="mt-2 text-2xl font-bold sm:text-3xl">
            Live Cricket
          </h2>

          <p className="mt-1 text-sm text-slate-400">
            Every ball. Every moment. Real time.
          </p>
        </div>

        {loading && (
          <div className="flex items-center justify-center
            gap-3 rounded-2xl border border-slate-800 p-12">

            <LoaderCircle className="animate-spin
              text-emerald-400" />

            Loading live match...
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border
            border-red-900 bg-red-950/40 p-4 text-red-400">
            {error}
          </div>
        )}

        {match && score && (
          <section className="rounded-2xl border
            border-slate-800 bg-slate-900 p-5 sm:p-8">

            <div className="flex items-center justify-between">
              <p className="text-xs uppercase tracking-wider
                text-slate-400">
                T20 · Demo Match
              </p>

              <span className="flex items-center gap-2
                rounded-full bg-emerald-500/10 px-3 py-1
                text-xs font-semibold text-emerald-400">

                <Radio size={14} />
                LIVE
              </span>
            </div>

            <div className="mt-8 flex flex-wrap
              items-center justify-between gap-4">

              <div>
                <p className="text-lg font-semibold">
                  {score.battingTeam === "India"
                    ? "🇮🇳" : "🇦🇺"}{" "}
                  {score.battingTeam}
                </p>

                <div className="mt-2 text-5xl font-bold
                  tracking-tight sm:text-6xl">
                  {score.runs}/{score.wickets}
                </div>

                <p className="mt-2 text-slate-400">
                  {score.overs} / {match.total_overs} overs
                </p>
              </div>

              <div className="text-right">
                <p className="text-lg font-semibold">
                  {score.bowlingTeam === "India"
                    ? "🇮🇳" : "🇦🇺"}{" "}
                  {score.bowlingTeam}
                </p>

                {match.current_innings === 2 &&
match.firstInnings ? (
  <>
    <p className="mt-2 text-3xl font-bold">
      {match.firstInnings.runs}/
      {match.firstInnings.wickets}
    </p>

    <p className="mt-2 text-sm text-slate-400">
      {match.firstInnings.overs} overs
    </p>
  </>
) : (
  <p className="mt-2 text-sm text-slate-400">
    Yet to bat
  </p>
)}
              </div>
            </div>
{match.current_innings === 2 &&
score.target != null && (
  <div className="mt-6 rounded-xl border
    border-emerald-500/20 bg-emerald-500/5 p-4">

    <p className="text-center text-sm font-semibold
      text-emerald-400 sm:text-base">

      {score.runsRequired === 0
        ? `${score.battingTeam} won the match!`
        : `${score.battingTeam} need ${score.runsRequired}
           runs from ${score.ballsRemaining} balls`}
    </p>

    <div className="mt-4 grid grid-cols-2 gap-4
      text-center">

      <div>
        <p className="text-xs text-slate-400">
          Target
        </p>

        <p className="mt-1 text-xl font-bold">
          {score.target}
        </p>
      </div>

      <div>
        <p className="text-xs text-slate-400">
          Required Run Rate
        </p>

        <p className="mt-1 text-xl font-bold">
          {requiredRunRate}
        </p>
      </div>

    </div>
  </div>
)}
            <div className="mt-6 grid grid-cols-3 gap-3
              border-y border-slate-800 py-5">

              <div>
                <p className="text-xs text-slate-400">
                  Run Rate
                </p>
                <p className="mt-1 text-xl font-bold
                  text-emerald-400">
                  {Number(score.runRate).toFixed(2)}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-400">
                  Innings
                </p>
                <p className="mt-1 text-xl font-bold">
                  {match.current_innings}
                </p>
              </div>

              <div>
                <p className="text-xs text-slate-400">
                  Match Cycle
                </p>
                <p className="mt-1 text-xl font-bold">
                  {match.cycle}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <p className="mb-3 text-xs font-semibold
                uppercase tracking-wider text-slate-400">
                Recent Deliveries
              </p>

              <div className="flex flex-wrap gap-2">
                {currentBalls.slice(-6).map(ball => (
                  <BallBadge key={ball.seq} ball={ball} />
                ))}

                {currentBalls.length === 0 && (
                  <p className="text-sm text-slate-500">
                    Waiting for deliveries...
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Feature sections */}
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              title: "Predict Next Over",
              description: "Predict runs and earn points.",
              icon: Target,
              color: "text-emerald-400"
            },
            {
              title: "Leaderboard",
              description: "Compete with other cricket fans.",
              icon: Trophy,
              color: "text-amber-400"
            },
            {
              title: "Fan Chat",
              description: "Discuss every moment of the match.",
              icon: MessageCircle,
              color: "text-blue-400"
            },
            {
              title: "Ask AI",
              description: "Your intelligent cricket companion.",
              icon: Sparkles,
              color: "text-purple-400"
            }
          ].map(feature => (
            <section
              key={feature.title}
              className="rounded-2xl border border-slate-800
                bg-slate-900 p-5"
            >
              <feature.icon className={feature.color} />

              <h3 className="mt-3 text-lg font-semibold">
                {feature.title}
              </h3>

              <p className="mt-1 text-sm text-slate-400">
                {feature.description}
              </p>

              <p className="mt-4 text-xs text-slate-500">
                Coming soon
              </p>
            </section>
          ))}
        </div>

        {/* Ball-by-ball feed */}
        <section className="rounded-2xl border
          border-slate-800 bg-slate-900 p-5">

          <h3 className="mb-4 text-lg font-semibold">
            Ball-by-Ball Updates
          </h3>

          {currentBalls.length === 0 && (
            <p className="text-sm text-slate-400">
              Waiting for live updates...
            </p>
          )}

          {currentBalls.slice(-10).reverse().map(ball => (
            <div key={ball.seq}
              className="flex items-center gap-4 border-b
                border-slate-800 py-3 last:border-0">

              <span className="w-10 text-sm text-slate-400">
                {ball.over_number}.{ball.ball_number}
              </span>

              <BallBadge ball={ball} />

              <div>
                <p className="text-sm font-medium">
                  {ball.bowler} to {ball.batsman}
                </p>

                <p className="text-xs text-slate-400">
                  {ball.commentary ||
                    (ball.is_wicket
                      ? "Wicket!"
                      : ball.extra_type ||
                        `${ball.runs} run(s)`)}
                </p>
              </div>
            </div>
          ))}
        </section>

        <footer className="py-4 text-center
          text-xs text-slate-500">
          Krikbuzz Live · AI-powered cricket match centre
        </footer>

      </main>
        {showAuth && (
        <AuthModal
          auth={auth}
          onClose={() => setShowAuth(false)}
        />
      )}

    </div>
  );
}

export default App;
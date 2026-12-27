import { useState } from "react";
import { X, LoaderCircle, UserRound } from "lucide-react";

export default function AuthModal({
  auth,
  onClose
}) {

  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();

    const credentials =
      mode === "signup"
        ? { name, email, password }
        : { email, password };

    const success = await auth.authenticate(
      mode,
      credentials
    );

    if (success) onClose();
  }

  const inputStyle =
    "w-full rounded-xl border border-slate-700 " +
    "bg-slate-950 px-4 py-3 text-white " +
    "outline-none focus:border-emerald-500";

  return (
    <div className="fixed inset-0 z-50 flex
      items-center justify-center bg-black/70
      p-4 backdrop-blur-sm">

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="relative w-full max-w-md
        rounded-2xl border border-slate-700
        bg-slate-900 p-6 shadow-2xl
        max-h-[90vh] overflow-y-auto">

        <button
          onClick={onClose}
          aria-label="Close authentication"
          className="absolute right-4 top-4
          text-slate-400 hover:text-white">

          <X size={22} />
        </button>

        <UserRound
          className="mb-4 text-emerald-400"
          size={32}
        />

        <h2
          id="auth-title"
          className="text-2xl font-bold">

          {mode === "login"
            ? "Welcome back"
            : "Join Krikbuzz Live"}
        </h2>

        <p className="mt-2 text-sm text-slate-400">
          Predict, compete and connect with fans.
        </p>

        <form
          onSubmit={handleSubmit}
          className="mt-6 space-y-4">

          {mode === "signup" && (
            <div>
              <label className="mb-2 block text-sm">
                Full Name
              </label>

              <input
                className={inputStyle}
                value={name}
                onChange={e => setName(e.target.value)}
                autoComplete="name"
                required
                maxLength={100}
              />
            </div>
          )}

          <div>
            <label className="mb-2 block text-sm">
              Email
            </label>

            <input
              type="email"
              className={inputStyle}
              value={email}
              onChange={e => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>

          <div>
            <label className="mb-2 block text-sm">
              Password
            </label>

            <input
              type="password"
              className={inputStyle}
              value={password}
              onChange={e => setPassword(e.target.value)}
              autoComplete={
                mode === "signup"
                  ? "new-password"
                  : "current-password"
              }
              minLength={8}
              required
            />
          </div>

          {auth.error && (
            <p role="alert"
              className="rounded-lg bg-red-500/10
              p-3 text-sm text-red-400">
              {auth.error}
            </p>
          )}

          <button
            type="submit"
            disabled={auth.loading}
            className="flex w-full items-center
            justify-center gap-2 rounded-xl
            bg-emerald-500 py-3 font-semibold
            text-slate-950 hover:bg-emerald-400
            disabled:opacity-50">

            {auth.loading && (
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
            )}

            {mode === "login"
              ? "Login"
              : "Create Account"}
          </button>

        </form>

        <p className="mt-5 text-center
          text-sm text-slate-400">

          {mode === "login"
            ? "New to Krikbuzz? "
            : "Already registered? "}

          <button
            type="button"
            onClick={() => setMode(
              mode === "login" ? "signup" : "login"
            )}
            className="font-semibold text-emerald-400">

            {mode === "login" ? "Sign up" : "Login"}
          </button>
        </p>

      </section>
    </div>
  );
}
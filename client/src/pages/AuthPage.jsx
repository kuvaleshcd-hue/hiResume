import { useId, useState } from "react";
import { AlertCircle, CheckCircle2, Cpu, Eye, EyeOff, Lock, Sparkles } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function AuthPage() {
  const { login, register, aiStatus } = useAuth();
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState("");

  const formId = useId();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError("");

    const form = e.currentTarget;
    if (!form.checkValidity()) {
      const firstInvalid = form.querySelector(":invalid");
      firstInvalid?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        await login({ email, password });
      } else {
        await register({ name, email, password, targetRole });
      }
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center bg-[var(--bg-canvas)] px-4 py-10">
      <main className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-xl lg:grid-cols-2">
        <section className="flex flex-col justify-between bg-[var(--brand)] p-8 text-[var(--brand-contrast)] sm:p-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {aiStatus.provider === "gemini"
                  ? "Cloud AI · Gemini Powered"
                  : "100% Local AI · Zero Subscriptions"}
              </span>
            </div>
            <h1 className="mt-6 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Resux AI Resume Maker
            </h1>
            <p className="mt-3 text-sm leading-relaxed opacity-90 sm:text-base">
              Craft ATS-optimized resumes, match job descriptions, score readability and
              relevance, generate tailored cover letters, and export pixel-crisp PDFs —
              powered by {aiStatus.provider === "gemini" ? "Google Gemini" : "local Ollama"}.
            </p>
          </div>

          <ul className="mt-8 space-y-3 text-sm">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>5 ATS-ready layouts: ATS Executive, Modern, Classic, Minimal &amp; Bold</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>4-axis AI scoring &amp; job description keyword gap matching</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Headless Chrome Puppeteer A4 PDF export &amp; MongoDB storage</span>
            </li>
          </ul>

          <div className="mt-8 flex items-center gap-2 rounded-xl bg-black/15 px-4 py-3 text-xs">
            <Cpu className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {aiStatus.checking
                ? "Checking AI service..."
                : aiStatus.available
                ? `${aiStatus.provider === "gemini" ? "Gemini" : "Ollama"} online (${aiStatus.defaultModel})`
                : aiStatus.provider === "gemini"
                ? "Gemini API key not configured on server"
                : "Ollama offline — start Ollama locally when ready for AI generation"}
            </span>
          </div>
        </section>

        <section className="p-8 sm:p-10">
          <div className="flex items-center gap-2 rounded-xl bg-[var(--bg-subtle)] p-1 border border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setServerError("");
              }}
              aria-pressed={mode === "login"}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === "login"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setServerError("");
              }}
              aria-pressed={mode === "register"}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition-colors ${
                mode === "register"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="mt-6 text-2xl font-bold text-[var(--text-primary)]">
            {mode === "login" ? "Welcome back" : "Create your local workspace"}
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {mode === "login"
              ? "Sign in with your account to access saved resumes and cover letters."
              : "Accounts are stored locally in your MongoDB database."}
          </p>

          {serverError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-3.5 py-2.5 text-sm text-[var(--danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{serverError}</span>
            </div>
          )}

          <form
            id={formId}
            onSubmit={handleSubmit}
            className="mt-6 space-y-4"
            noValidate
          >
            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
                >
                  Full name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="field-input"
                  placeholder="Alex Morgan"
                />
                <div className="field-error">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Please enter your full name.</span>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
              >
                Email address <span aria-hidden="true">*</span>
              </label>
              <input
                id="auth-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="field-input"
                placeholder="you@example.com"
              />
              <div className="field-error">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Enter a valid email address like you@example.com.</span>
              </div>
            </div>

            <div>
              <label
                htmlFor="auth-password"
                className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
              >
                Password <span aria-hidden="true">*</span>
              </label>
              <span
                id="password-hint"
                className="mb-1.5 block text-xs text-[var(--text-secondary)]"
              >
                At least 6 characters.
              </span>
              <div className="relative">
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  minLength={6}
                  required
                  aria-describedby="password-hint"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="field-input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute inset-y-0 right-1 my-auto inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              <div className="field-error">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Password must be at least 6 characters.</span>
              </div>
            </div>

            {mode === "register" && (
              <div>
                <label
                  htmlFor="auth-role"
                  className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
                >
                  Target job role (optional)
                </label>
                <input
                  id="auth-role"
                  name="targetRole"
                  type="text"
                  value={targetRole}
                  onChange={(e) => setTargetRole(e.target.value)}
                  className="field-input"
                  placeholder="e.g. Full-Stack Software Engineer"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-3 text-sm font-semibold text-[var(--brand-contrast)] transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-60"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>
                {submitting
                  ? mode === "login"
                    ? "Signing in..."
                    : "Creating account..."
                  : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
              </span>
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}

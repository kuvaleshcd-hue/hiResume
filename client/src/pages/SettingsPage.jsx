import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Cpu, RefreshCw, Save } from "lucide-react";
import { useAuth } from "../context/AuthContext";

function readThemePref() {
  try {
    const val = localStorage.getItem("color-scheme");
    if (val === "light" || val === "dark") return val;
  } catch {
    // Ignore storage issues.
  }
  return "system";
}

export default function SettingsPage() {
  const { user, aiStatus, refreshAiStatus, updatePreferences } = useAuth();
  const isGemini = aiStatus.provider === "gemini";
  const providerLabel = isGemini ? "Gemini Cloud AI" : "Local Ollama";

  const resolvedDefaultModel =
    aiStatus.defaultModel || (isGemini ? "gemini-2.5-flash" : "qwen2.5:7b");

  const [name, setName] = useState(user?.name || "");
  const [targetRole, setTargetRole] = useState(user?.targetRole || "");
  const [preferredModel, setPreferredModel] = useState(
    user?.preferredModel || resolvedDefaultModel
  );
  const [themePref, setThemePref] = useState(readThemePref);
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setStatus("");
    try {
      await updatePreferences({ name, targetRole, preferredModel });
      setStatus("Preferences saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleThemeSelect = (choice) => {
    setThemePref(choice);
    const meta = document.querySelector('meta[name="color-scheme"]');
    try {
      if (choice === "light" || choice === "dark") {
        localStorage.setItem("color-scheme", choice);
        meta?.setAttribute("content", choice);
      } else {
        localStorage.removeItem("color-scheme");
        meta?.setAttribute("content", "light dark");
      }
    } catch {
      meta?.setAttribute("content", choice === "system" ? "light dark" : choice);
    }
  };

  const availableModels = Array.from(
    new Set([
      ...(isGemini
        ? ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"]
        : ["qwen2.5:7b", "qwen2.5:3b"]),
      ...(aiStatus.models || []).map((m) => m.name),
    ])
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Workspace &amp; AI Settings
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Manage your {providerLabel} model selection, profile defaults, and appearance.
        </p>
      </div>

      {status && (
        <div
          role="status"
          className="rounded-xl border border-emerald-600/30 bg-[var(--success-soft)] px-4 py-2.5 text-sm text-[var(--success)]"
        >
          {status}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-2.5 text-sm text-[var(--danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand)]">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold">{providerLabel} Connection</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Endpoint: {aiStatus.baseUrl || (isGemini ? "Google Gemini API" : "http://127.0.0.1:11434")}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={refreshAiStatus}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-muted)]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Check Status</span>
          </button>
        </div>

        <div className="mt-4 flex items-center gap-2 text-sm">
          {aiStatus.available ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--success)]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                Connected — {aiStatus.models?.length || 0} {isGemini ? "Gemini" : "local"} model(s) ready
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--warning)]">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              <span>
                {isGemini
                  ? "Gemini API key not configured on server."
                  : "Ollama unreachable. Run `ollama serve` in Terminal."}
              </span>
            </span>
          )}
        </div>
      </section>

      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5"
      >
        <h2 className="text-base font-bold">Profile &amp; Model Preferences</h2>

        <div>
          <label htmlFor="set-name" className="mb-1 block text-xs font-semibold">
            Display Name
          </label>
          <input
            id="set-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="field-input"
            required
          />
        </div>

        <div>
          <label htmlFor="set-role" className="mb-1 block text-xs font-semibold">
            Default Target Role
          </label>
          <input
            id="set-role"
            type="text"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="field-input"
            placeholder="Full-Stack Software Engineer"
          />
        </div>

        <div>
          <label htmlFor="set-model" className="mb-1 block text-xs font-semibold">
            Preferred AI Model ({providerLabel})
          </label>
          <select
            id="set-model"
            value={availableModels.includes(preferredModel) ? preferredModel : resolvedDefaultModel}
            onChange={(e) => setPreferredModel(e.target.value)}
            className="field-input"
          >
            {availableModels.map((modelName) => (
              <option key={modelName} value={modelName}>
                {modelName}
                {isGemini
                  ? " (Cloud)"
                  : aiStatus.models?.some((m) => m.name === modelName)
                    ? " (Installed)"
                    : " (Pull via ollama pull)"}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-contrast)] hover:bg-[var(--brand-hover)] disabled:opacity-60"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>{saving ? "Saving..." : "Save Settings"}</span>
        </button>
      </form>

      <fieldset className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <legend className="px-1 text-base font-bold">Appearance</legend>
        <p className="text-xs text-[var(--text-secondary)]">
          Resume paper previews always stay bright white for accurate print contrast.
        </p>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {[
            {
              id: "system",
              label: `System (Currently ${systemDark ? "dark" : "light"})`,
            },
            { id: "light", label: "Light" },
            { id: "dark", label: "Dark" },
          ].map((opt) => (
            <label
              key={opt.id}
              className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 text-sm font-medium ${
                themePref === opt.id
                  ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
              }`}
            >
              <input
                type="radio"
                name="theme-preference"
                value={opt.id}
                checked={themePref === opt.id}
                onChange={() => handleThemeSelect(opt.id)}
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

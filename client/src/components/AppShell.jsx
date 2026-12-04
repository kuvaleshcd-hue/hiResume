import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import {
  Cpu,
  FileCheck2,
  FileText,
  LayoutDashboard,
  LogOut,
  Mail,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Target,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

function getActiveThemeState() {
  try {
    const saved = localStorage.getItem("color-scheme");
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Ignore storage access errors.
  }
  return "system";
}

function applyThemeChoice(choice) {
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
}

export default function AppShell() {
  const { user, logout, aiStatus, refreshAiStatus } = useAuth();
  const location = useLocation();
  const [themePref, setThemePref] = useState(getActiveThemeState);
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);

    const onStorage = (e) => {
      if (e.key === "color-scheme") {
        const next = e.newValue === "light" || e.newValue === "dark" ? e.newValue : "system";
        setThemePref(next);
        applyThemeChoice(next);
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      mq.removeEventListener("change", onChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const effectiveDark = themePref === "dark" || (themePref === "system" && systemDark);

  const toggleQuickTheme = () => {
    const target = effectiveDark ? "light" : "dark";
    const systemDefault = systemDark ? "dark" : "light";
    const nextPref = target === systemDefault ? "system" : target;
    setThemePref(nextPref);
    applyThemeChoice(nextPref);
  };

  useEffect(() => {
    const pathTitles = {
      "/": "Dashboard | Resux Local",
      "/builder": "Resume Studio | Resux Local",
      "/matcher": "JD Matcher | Resux Local",
      "/cover-letters": "Cover Letters | Resux Local",
      "/settings": "Settings | Resux Local",
    };
    const matched = Object.keys(pathTitles).find((p) =>
      p === "/" ? location.pathname === "/" : location.pathname.startsWith(p)
    );
    document.title = pathTitles[matched] || "Resux Local — AI Resume Maker";
  }, [location.pathname]);

  const navItems = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/builder", label: "Resume Studio", icon: FileText },
    { to: "/matcher", label: "JD Matcher", icon: Target },
    { to: "/cover-letters", label: "Cover Letters", icon: Mail },
    { to: "/settings", label: "Settings", icon: Settings },
  ];

  const isGroq = aiStatus.provider === "groq";
  const providerLabel = isGroq ? "Groq" : "Ollama";
  const activeModel =
    (isGroq
      ? user?.preferredModel && !user.preferredModel.includes(":")
        ? user.preferredModel
        : aiStatus.defaultModel
      : user?.preferredModel && user.preferredModel.includes(":")
        ? user.preferredModel
        : aiStatus.defaultModel) || (isGroq ? "llama-3.3-70b-versatile" : "qwen2.5:7b");

  const isBuilderRoute = location.pathname.startsWith("/builder");

  return (
    <div
      className={`min-h-dvh flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] ${
        isBuilderRoute ? "lg:h-dvh lg:overflow-hidden" : ""
      }`}
    >
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 shrink-0 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--brand)] text-[var(--brand-contrast)] shadow-sm">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight">Resux</span>
                <span className="rounded-full bg-[var(--brand-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--brand)]">
                  MERN + {providerLabel}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                AI Resume &amp; Career Studio
              </p>
            </div>
          </div>

          <nav aria-label="Primary" className="flex flex-wrap items-center gap-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                  }`
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={refreshAiStatus}
              title={`Refresh ${providerLabel} AI connection`}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
                aiStatus.available
                  ? "border-emerald-600/25 bg-[var(--success-soft)] text-[var(--success)]"
                  : "border-amber-600/30 bg-[var(--warning-soft)] text-[var(--warning)]"
              }`}
            >
              <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {aiStatus.available ? `${providerLabel}: ${activeModel}` : `${providerLabel} Offline`}
              </span>
            </button>

            <button
              type="button"
              onClick={toggleQuickTheme}
              aria-label={effectiveDark ? "Switch to light theme" : "Switch to dark theme"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
            >
              {effectiveDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <div className="hidden items-center gap-2 border-l border-[var(--border-subtle)] pl-2 sm:flex">
              <div className="text-right leading-tight">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {user?.name}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">
                  <FileCheck2 className="mr-0.5 inline h-3 w-3" aria-hidden="true" />
                  Cloud Workspace
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className={`mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 ${
          isBuilderRoute ? "lg:flex lg:min-h-0 lg:flex-col lg:py-4" : ""
        }`}
      >
        <Outlet />
      </main>
    </div>
  );
}

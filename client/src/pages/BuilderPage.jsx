import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  Download,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { aiApi, resumeApi } from "../services/api";
import {
  ACCENT_COLORS,
  clampFontSize,
  createEmptyResume,
  FONT_SIZE_PRESETS,
  resolveSectionOrder,
  SECTION_ORDER_META,
  SECTION_ORDER_PRESETS,
  TEMPLATE_DEFAULT_SECTION_ORDERS,
  TEMPLATES,
} from "../utils/resumeDefaults";
import ResumePreview from "../templates/ResumePreview";

const SECTIONS = [
  { id: "personal", label: "Personal" },
  { id: "summary", label: "Objective & AI" },
  { id: "experience", label: "Experience" },
  { id: "projects", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "education", label: "Education & Achievements" },
  { id: "review", label: "Templates & Score" },
];

function normalizeCommaItems(items = []) {
  return items.map((s) => String(s || "").trim()).filter(Boolean);
}

/**
 * Controlled comma-separated list input that preserves spaces and cursor position
 * while typing, syncing back to the parent array without trimming mid-edit.
 */
function CommaListInput({ items = [], onItemsChange, ...inputProps }) {
  const [text, setText] = useState(() => normalizeCommaItems(items).join(", "));
  const lastEmittedRef = useRef(normalizeCommaItems(items).join("|"));

  useEffect(() => {
    const incomingKey = normalizeCommaItems(items).join("|");
    if (incomingKey !== lastEmittedRef.current) {
      lastEmittedRef.current = incomingKey;
      setText(normalizeCommaItems(items).join(", "));
    }
  }, [items]);

  return (
    <input
      type="text"
      value={text}
      onChange={(e) => {
        const nextText = e.target.value;
        setText(nextText);
        const parsed = nextText
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        lastEmittedRef.current = parsed.join("|");
        onItemsChange(parsed);
      }}
      onBlur={() => {
        setText(normalizeCommaItems(items).join(", "));
      }}
      {...inputProps}
    />
  );
}

export default function BuilderPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const editorScrollRef = useRef(null);

  const [resume, setResume] = useState(() => createEmptyResume(user));
  const [activeSection, setActiveSection] = useState("personal");
  const [loading, setLoading] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [aiBusy, setAiBusy] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [summaryTone, setSummaryTone] = useState("impactful");
  const [summaryAlternatives, setSummaryAlternatives] = useState([]);
  const [expNotes, setExpNotes] = useState({});
  const [suggestedSkills, setSuggestedSkills] = useState([]);
  const [previewZoom, setPreviewZoom] = useState(0.85);
  const [reorderStatus, setReorderStatus] = useState("");
  const sectionBtnRefs = useRef({});

  useEffect(() => {
    if (!id) {
      setResume(createEmptyResume(user));
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");
    resumeApi
      .get(id)
      .then((data) => {
        if (!cancelled) setResume(data.resume);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id, user]);

  const saveResume = useCallback(
    async (nextResume = resume) => {
      setSaving(true);
      setError("");
      try {
        if (nextResume._id) {
          const { resume: updated } = await resumeApi.update(nextResume._id, nextResume);
          setResume(updated);
          setStatus("Resume saved to MongoDB.");
          return updated;
        }
        const { resume: created } = await resumeApi.create(nextResume);
        setResume(created);
        setStatus("Resume created and saved.");
        navigate(`/builder/${created._id}`, { replace: true });
        return created;
      } catch (err) {
        setError(err.message);
        return null;
      } finally {
        setSaving(false);
      }
    },
    [navigate, resume]
  );

  const handleExportPdf = async () => {
    setExporting(true);
    setError("");
    try {
      await resumeApi.exportPdf(resume);
      setStatus("PDF exported via Puppeteer.");
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleGenerateSummary = async () => {
    setAiBusy("summary");
    setError("");
    try {
      const data = await aiApi.generateSummary({
        resume,
        targetRole: resume.targetRole,
        tone: summaryTone,
      });
      setResume((prev) => ({ ...prev, summary: data.summary || prev.summary }));
      setSummaryAlternatives(data.alternatives || []);
      setStatus(`Summary generated with ${data.model}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAiBusy("");
    }
  };

  const handleEnhanceExperience = async (index) => {
    const exp = resume.experience[index];
    setAiBusy(`exp-${index}`);
    setError("");
    try {
      const data = await aiApi.enhanceBullets({
        role: exp.role,
        company: exp.company,
        rawNotes: expNotes[index] || "",
        bullets: exp.bullets,
        targetRole: resume.targetRole,
      });
      if (data.bullets?.length) {
        setResume((prev) => {
          const next = [...prev.experience];
          next[index] = { ...next[index], bullets: data.bullets };
          return { ...prev, experience: next };
        });
        setStatus(`Enhanced bullets for ${exp.role || "experience"} using ${data.model}.`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setAiBusy("");
    }
  };

  const handleGenerateProjectBullets = async (index) => {
    const proj = resume.projects[index];
    if (!proj?.link || !String(proj.link).trim()) {
      setError("Enter a public GitHub repository URL for this project first.");
      return;
    }
    setAiBusy(`proj-${index}`);
    setError("");
    try {
      const data = await aiApi.generateProjectBullets({
        githubUrl: proj.link,
        projectName: proj.name,
        techStack: proj.techStack,
        targetRole: resume.targetRole,
      });
      setResume((prev) => {
        const next = [...prev.projects];
        const current = next[index];
        if (!current) return prev;
        next[index] = {
          ...current,
          name: current.name?.trim() ? current.name : data.suggestedName || current.name,
          techStack:
            current.techStack?.length > 0
              ? current.techStack
              : data.suggestedTechStack || current.techStack,
          demoLink:
            current.demoLink?.trim() || !/^https?:\/\//i.test(data.repo?.homepage || "")
              ? current.demoLink
              : data.repo.homepage,
          bullets: data.bullets?.length ? data.bullets : current.bullets,
        };
        return { ...prev, projects: next };
      });
      setStatus(
        `Generated 2 bullets from ${data.repo?.fullName || "GitHub"} using ${data.model}.`
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setAiBusy("");
    }
  };

  const handleSuggestSkills = async () => {
    setAiBusy("skills");
    setError("");
    try {
      const data = await aiApi.suggestSkills({
        resume,
        targetRole: resume.targetRole,
      });
      setSuggestedSkills(data.missingCoreSkills || []);
      if (data.groups?.length) {
        setResume((prev) => {
          const existingMap = new Map(
            (prev.skills || []).map((g) => [g.category.toLowerCase(), [...(g.items || [])]])
          );
          for (const group of data.groups) {
            const key = group.category.toLowerCase();
            const current = existingMap.get(key) || [];
            const merged = Array.from(new Set([...current, ...group.items]));
            existingMap.set(key, merged);
          }
          const mergedGroups = [];
          for (const g of prev.skills || []) {
            const key = g.category.toLowerCase();
            if (existingMap.has(key)) {
              mergedGroups.push({ category: g.category, items: existingMap.get(key) });
              existingMap.delete(key);
            }
          }
          for (const g of data.groups) {
            const key = g.category.toLowerCase();
            if (existingMap.has(key)) {
              mergedGroups.push({ category: g.category, items: existingMap.get(key) });
              existingMap.delete(key);
            }
          }
          return { ...prev, skills: mergedGroups };
        });
      }
      setStatus(`Merged ATS skills suggested by ${data.model}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAiBusy("");
    }
  };

  const handleScoreResume = async () => {
    setAiBusy("score");
    setError("");
    try {
      let targetId = resume._id;
      if (!targetId) {
        const saved = await saveResume(resume);
        targetId = saved?._id;
      } else {
        await resumeApi.update(targetId, resume);
      }

      const scoreData = await aiApi.scoreResume({
        resumeId: targetId,
        resume,
        targetRole: resume.targetRole,
      });

      setResume((prev) => ({
        ...prev,
        aiScore: {
          overall: scoreData.overall,
          relevance: scoreData.relevance,
          readability: scoreData.readability,
          structure: scoreData.structure,
          completeness: scoreData.completeness,
          strengths: scoreData.strengths,
          improvements: scoreData.improvements,
          summaryNote: scoreData.summaryNote,
          evaluatedAt: scoreData.evaluatedAt,
        },
      }));
      setActiveSection("review");
      setStatus(`Scored ${scoreData.overall}/100 with ${scoreData.model}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAiBusy("");
    }
  };

  const updatePersonal = (field, value) => {
    setResume((prev) => ({
      ...prev,
      personalInfo: { ...prev.personalInfo, [field]: value },
    }));
  };

  const updateExperienceField = (index, field, value) => {
    setResume((prev) => {
      const next = [...prev.experience];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, experience: next };
    });
  };

  const updateProjectField = (index, field, value) => {
    setResume((prev) => {
      const next = [...prev.projects];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, projects: next };
    });
  };

  const updateEducationField = (index, field, value) => {
    setResume((prev) => {
      const next = [...prev.education];
      next[index] = { ...next[index], [field]: value };
      return { ...prev, education: next };
    });
  };

  const currentFontSize = clampFontSize(resume.fontSize ?? 100);
  const setResumeFontSize = (nextSize) => {
    setResume((prev) => ({ ...prev, fontSize: clampFontSize(nextSize) }));
  };

  const currentSectionOrder = resolveSectionOrder(
    resume.sectionOrder,
    resume.template || "ats"
  );

  const hasSectionContent = (sectionId) => {
    switch (sectionId) {
      case "summary":
        return Boolean(String(resume.summary || "").trim());
      case "education":
        return (resume.education || []).some((ed) => ed.school || ed.degree);
      case "skills":
        return (resume.skills || []).some((g) => (g.items || []).filter(Boolean).length > 0);
      case "experience":
        return (resume.experience || []).some((e) => e.role || e.company);
      case "projects":
        return (resume.projects || []).some((p) => p.name);
      case "achievements":
        return (resume.achievements || []).some(Boolean);
      case "certifications":
        return (resume.certifications || []).some((c) => c.name);
      case "languages":
        return (resume.languages || []).some((l) => String(l || "").trim());
      default:
        return false;
    }
  };

  const moveSection = (index, delta) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= currentSectionOrder.length) return;
    const nextOrder = [...currentSectionOrder];
    const [movedId] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIdx, 0, movedId);

    setResume((prev) => ({ ...prev, sectionOrder: nextOrder }));
    const label = SECTION_ORDER_META[movedId]?.label || movedId;
    setReorderStatus(
      `Moved ${label} to position ${targetIdx + 1} of ${nextOrder.length}.`
    );

    requestAnimationFrame(() => {
      const hitBoundary =
        (delta < 0 && targetIdx === 0) ||
        (delta > 0 && targetIdx === nextOrder.length - 1);
      const focusDir = hitBoundary ? (delta < 0 ? "down" : "up") : delta < 0 ? "up" : "down";
      const btn = sectionBtnRefs.current[`${movedId}-${focusDir}`];
      btn?.focus({ preventScroll: true });
    });
  };

  const applySectionPreset = (order, presetLabel) => {
    const resolved = resolveSectionOrder(order, resume.template || "ats");
    setResume((prev) => ({ ...prev, sectionOrder: resolved }));
    setReorderStatus(`Applied ${presetLabel} section order.`);
  };

  const resetSectionOrder = () => {
    const defaults =
      TEMPLATE_DEFAULT_SECTION_ORDERS[resume.template || "ats"] ||
      TEMPLATE_DEFAULT_SECTION_ORDERS.ats;
    setResume((prev) => ({ ...prev, sectionOrder: [] }));
    setReorderStatus(
      `Reset section order to ${resume.template || "ats"} template default (${defaults.length} sections).`
    );
  };

  const handleSelectSection = (sectionId) => {
    setActiveSection(sectionId);
    if (editorScrollRef.current) {
      editorScrollRef.current.scrollTop = 0;
    }
  };

  const scrollNewItemIntoView = (selector) => {
    requestAnimationFrame(() => {
      const container = editorScrollRef.current;
      if (!container) return;
      const cards = container.querySelectorAll(selector);
      const last = cards[cards.length - 1];
      if (!last) return;
      last.scrollIntoView({ behavior: "smooth", block: "nearest" });
      const firstField = last.querySelector("input, textarea");
      firstField?.focus({ preventScroll: true });
    });
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
        Loading resume studio...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          <h1 className="visually-hidden">Resume Studio</h1>
          <label htmlFor="resume-title-input" className="visually-hidden">
            Resume title
          </label>
          <input
            id="resume-title-input"
            type="text"
            value={resume.title}
            onChange={(e) => setResume((prev) => ({ ...prev, title: e.target.value }))}
            className="min-w-48 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-base font-bold text-[var(--text-primary)]"
            placeholder="Resume Title"
          />
          <label htmlFor="resume-role-input" className="visually-hidden">
            Target role
          </label>
          <input
            id="resume-role-input"
            type="text"
            value={resume.targetRole || ""}
            onChange={(e) => setResume((prev) => ({ ...prev, targetRole: e.target.value }))}
            className="min-w-44 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--text-primary)]"
            placeholder="Target Role (e.g. Full Stack AI Developer)"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleScoreResume}
            disabled={aiBusy === "score"}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-semibold hover:bg-[var(--bg-muted)] disabled:opacity-60"
          >
            <Award className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
            <span>{aiBusy === "score" ? "Scoring..." : "AI Score"}</span>
          </button>

          <button
            type="button"
            onClick={() => saveResume()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-contrast)] hover:bg-[var(--brand-hover)] disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-semibold hover:bg-[var(--bg-muted)] disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{exporting ? "Rendering PDF..." : "Export PDF"}</span>
          </button>
        </div>
      </div>

      {status && (
        <div
          role="status"
          className="shrink-0 rounded-xl border border-emerald-600/30 bg-[var(--success-soft)] px-4 py-2 text-sm text-[var(--success)]"
        >
          {status}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex shrink-0 items-center gap-2 rounded-xl border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-2 text-sm text-[var(--danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)]">
        <section className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] lg:col-span-6 lg:min-h-0">
          <nav
            aria-label="Resume sections"
            className="flex shrink-0 flex-wrap gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2"
          >
            {SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleSelectSection(sec.id)}
                aria-current={activeSection === sec.id ? "step" : undefined}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeSection === sec.id
                    ? "bg-[var(--brand)] text-[var(--brand-contrast)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {sec.label}
              </button>
            ))}
          </nav>

          <div ref={editorScrollRef} className="desktop-scroll-pane space-y-5 p-5 lg:min-h-0 lg:flex-1">
            {activeSection === "personal" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="p-fullname" className="mb-1 block text-xs font-semibold">
                    Full Name
                  </label>
                  <input
                    id="p-fullname"
                    type="text"
                    value={resume.personalInfo?.fullName || ""}
                    onChange={(e) => updatePersonal("fullName", e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="p-headline" className="mb-1 block text-xs font-semibold">
                    Professional Headline
                  </label>
                  <input
                    id="p-headline"
                    type="text"
                    value={resume.personalInfo?.headline || ""}
                    onChange={(e) => updatePersonal("headline", e.target.value)}
                    className="field-input"
                    placeholder="Full Stack AI Developer"
                  />
                </div>
                <div>
                  <label htmlFor="p-email" className="mb-1 block text-xs font-semibold">
                    Email
                  </label>
                  <input
                    id="p-email"
                    type="email"
                    value={resume.personalInfo?.email || ""}
                    onChange={(e) => updatePersonal("email", e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="p-phone" className="mb-1 block text-xs font-semibold">
                    Phone
                  </label>
                  <input
                    id="p-phone"
                    type="tel"
                    value={resume.personalInfo?.phone || ""}
                    onChange={(e) => updatePersonal("phone", e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="p-location" className="mb-1 block text-xs font-semibold">
                    Location
                  </label>
                  <input
                    id="p-location"
                    type="text"
                    value={resume.personalInfo?.location || ""}
                    onChange={(e) => updatePersonal("location", e.target.value)}
                    className="field-input"
                    placeholder="Bengaluru, Karnataka"
                  />
                </div>
                <div>
                  <label htmlFor="p-linkedin" className="mb-1 block text-xs font-semibold">
                    LinkedIn
                  </label>
                  <input
                    id="p-linkedin"
                    type="text"
                    value={resume.personalInfo?.linkedin || ""}
                    onChange={(e) => updatePersonal("linkedin", e.target.value)}
                    className="field-input"
                    placeholder="linkedin.com/in/username"
                  />
                </div>
                <div>
                  <label htmlFor="p-github" className="mb-1 block text-xs font-semibold">
                    GitHub
                  </label>
                  <input
                    id="p-github"
                    type="text"
                    value={resume.personalInfo?.github || ""}
                    onChange={(e) => updatePersonal("github", e.target.value)}
                    className="field-input"
                    placeholder="kuvaleshcd-hue"
                  />
                </div>
                <div>
                  <label htmlFor="p-website" className="mb-1 block text-xs font-semibold">
                    Portfolio / Website
                  </label>
                  <input
                    id="p-website"
                    type="text"
                    value={resume.personalInfo?.website || ""}
                    onChange={(e) => updatePersonal("website", e.target.value)}
                    className="field-input"
                    placeholder="https://kuvalesh.netlify.app"
                  />
                </div>
              </div>
            )}

            {activeSection === "summary" && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="summary-heading" className="mb-1 block text-xs font-semibold">
                      Section Heading
                    </label>
                    <select
                      id="summary-heading"
                      value={resume.summaryHeading || "OBJECTIVE"}
                      onChange={(e) =>
                        setResume((prev) => ({ ...prev, summaryHeading: e.target.value }))
                      }
                      className="field-input"
                    >
                      <option value="OBJECTIVE">OBJECTIVE</option>
                      <option value="SUMMARY">SUMMARY</option>
                      <option value="PROFESSIONAL SUMMARY">PROFESSIONAL SUMMARY</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="summary-tone" className="mb-1 block text-xs font-semibold">
                      AI Tone
                    </label>
                    <select
                      id="summary-tone"
                      value={summaryTone}
                      onChange={(e) => setSummaryTone(e.target.value)}
                      className="field-input"
                    >
                      <option value="impactful">Impactful &amp; Metrics-Driven</option>
                      <option value="technical">Deep Technical Architecture</option>
                      <option value="entry-level">Fresher / Early Career</option>
                      <option value="leadership">Senior / Leadership</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleGenerateSummary}
                      disabled={aiBusy === "summary"}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-3 py-2.5 text-sm font-semibold text-[var(--brand-contrast)] hover:bg-[var(--brand-hover)] disabled:opacity-60"
                    >
                      <Wand2 className="h-4 w-4" aria-hidden="true" />
                      <span>{aiBusy === "summary" ? "Generating..." : "AI Write"}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="resume-summary-box" className="mb-1 block text-xs font-semibold">
                    {resume.summaryHeading || "OBJECTIVE"} Text
                  </label>
                  <textarea
                    id="resume-summary-box"
                    rows={5}
                    value={resume.summary || ""}
                    onChange={(e) => setResume((prev) => ({ ...prev, summary: e.target.value }))}
                    className="field-input min-h-32"
                    placeholder="Concise career objective or summary highlighting core stack, experience, and goals..."
                  />
                </div>

                {summaryAlternatives.length > 0 && (
                  <div className="space-y-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      Alternative AI Variations (Click to Apply)
                    </h2>
                    {summaryAlternatives.map((alt, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => setResume((prev) => ({ ...prev, summary: alt }))}
                        className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-left text-xs text-[var(--text-primary)] hover:border-[var(--brand)]"
                      >
                        {alt}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeSection === "experience" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold">Work Experience</h2>
                  <button
                    type="button"
                    onClick={() =>
                      setResume((prev) => ({
                        ...prev,
                        experience: [
                          ...prev.experience,
                          {
                            company: "",
                            role: "",
                            subtitle: "",
                            location: "",
                            startDate: "",
                            endDate: "",
                            current: false,
                            bullets: [""],
                          },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Role</span>
                  </button>
                </div>

                {resume.experience.map((exp, idx) => (
                  <fieldset
                    key={idx}
                    className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
                  >
                    <legend className="px-1 text-xs font-semibold text-[var(--text-secondary)]">
                      Role #{idx + 1}
                    </legend>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor={`exp-role-${idx}`} className="mb-1 block text-xs font-medium">
                          Job Title
                        </label>
                        <input
                          id={`exp-role-${idx}`}
                          type="text"
                          value={exp.role}
                          onChange={(e) => updateExperienceField(idx, "role", e.target.value)}
                          className="field-input"
                        />
                      </div>
                      <div>
                        <label htmlFor={`exp-comp-${idx}`} className="mb-1 block text-xs font-medium">
                          Company
                        </label>
                        <input
                          id={`exp-comp-${idx}`}
                          type="text"
                          value={exp.company}
                          onChange={(e) => updateExperienceField(idx, "company", e.target.value)}
                          className="field-input"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor={`exp-sub-${idx}`} className="mb-1 block text-xs font-medium">
                          Subtitle / Award / Context (optional)
                        </label>
                        <input
                          id={`exp-sub-${idx}`}
                          type="text"
                          value={exp.subtitle || ""}
                          onChange={(e) => updateExperienceField(idx, "subtitle", e.target.value)}
                          className="field-input"
                          placeholder="e.g. Best Performer Award"
                        />
                      </div>
                      <div>
                        <label htmlFor={`exp-start-${idx}`} className="mb-1 block text-xs font-medium">
                          Start Date
                        </label>
                        <input
                          id={`exp-start-${idx}`}
                          type="text"
                          value={exp.startDate}
                          onChange={(e) => updateExperienceField(idx, "startDate", e.target.value)}
                          className="field-input"
                          placeholder="May"
                        />
                      </div>
                      <div>
                        <label htmlFor={`exp-end-${idx}`} className="mb-1 block text-xs font-medium">
                          End Date
                        </label>
                        <input
                          id={`exp-end-${idx}`}
                          type="text"
                          disabled={exp.current}
                          value={exp.current ? "Present" : exp.endDate}
                          onChange={(e) => updateExperienceField(idx, "endDate", e.target.value)}
                          className="field-input"
                          placeholder="Jul 2026"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(exp.current)}
                          onChange={(e) => updateExperienceField(idx, "current", e.target.checked)}
                        />
                        <span>Currently working here</span>
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            experience: prev.experience.filter((_, i) => i !== idx),
                          }))
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--danger)] hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove Role</span>
                      </button>
                    </div>

                    <div>
                      <label htmlFor={`exp-notes-${idx}`} className="mb-1 block text-xs font-medium">
                        Rough achievement notes for AI (optional)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id={`exp-notes-${idx}`}
                          type="text"
                          value={expNotes[idx] || ""}
                          onChange={(e) =>
                            setExpNotes((prev) => ({ ...prev, [idx]: e.target.value }))
                          }
                          className="field-input"
                          placeholder="e.g. Built REST APIs with FastAPI, cut latency by 35%"
                        />
                        <button
                          type="button"
                          onClick={() => handleEnhanceExperience(idx)}
                          disabled={aiBusy === `exp-${idx}`}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[var(--brand)] px-3 py-2 text-xs font-semibold text-[var(--brand-contrast)] disabled:opacity-60"
                        >
                          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {aiBusy === `exp-${idx}` ? "Rewriting..." : "Enhance Bullets"}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor={`exp-bullets-${idx}`} className="mb-1 block text-xs font-medium">
                        Achievement Bullets (one per line)
                      </label>
                      <textarea
                        id={`exp-bullets-${idx}`}
                        rows={4}
                        value={(exp.bullets || []).join("\n")}
                        onChange={(e) =>
                          updateExperienceField(idx, "bullets", e.target.value.split("\n"))
                        }
                        className="field-input min-h-24 text-xs"
                      />
                    </div>
                  </fieldset>
                ))}
              </div>
            )}

            {activeSection === "projects" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex-1 min-w-44">
                    <label htmlFor="projects-heading" className="mb-1 block text-xs font-semibold">
                      Projects Section Heading
                    </label>
                    <input
                      id="projects-heading"
                      type="text"
                      value={resume.projectsTitle || "Projects"}
                      onChange={(e) =>
                        setResume((prev) => ({ ...prev, projectsTitle: e.target.value }))
                      }
                      className="field-input"
                      placeholder="RELEVANT PROJECTS — SPEECH, NLP & AI"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setResume((prev) => ({
                        ...prev,
                        projects: [
                          ...prev.projects,
                          {
                            name: "",
                            role: "",
                            date: "",
                            subtitle: "",
                            link: "",
                            techStack: [],
                            description: "",
                            bullets: [],
                          },
                        ],
                      }))
                    }
                    className="mt-5 inline-flex items-center gap-1 rounded-lg bg-[var(--brand-soft)] px-3 py-2 text-xs font-semibold text-[var(--brand)]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Add Project</span>
                  </button>
                </div>

                {resume.projects.length === 0 && (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No projects yet. Add portfolio or hackathon work to strengthen ATS depth.
                  </p>
                )}

                {resume.projects.map((proj, idx) => (
                  <fieldset
                    key={idx}
                    className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
                  >
                    <legend className="px-1 text-xs font-semibold text-[var(--text-secondary)]">
                      Project #{idx + 1}
                    </legend>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor={`proj-name-${idx}`} className="mb-1 block text-xs font-medium">
                          Project Name (supports Title | Tagline)
                        </label>
                        <input
                          id={`proj-name-${idx}`}
                          type="text"
                          value={proj.name}
                          onChange={(e) => updateProjectField(idx, "name", e.target.value)}
                          className="field-input"
                        />
                      </div>
                      <div>
                        <label htmlFor={`proj-date-${idx}`} className="mb-1 block text-xs font-medium">
                          Date / Year
                        </label>
                        <input
                          id={`proj-date-${idx}`}
                          type="text"
                          value={proj.date || ""}
                          onChange={(e) => updateProjectField(idx, "date", e.target.value)}
                          className="field-input"
                          placeholder="2025 – 2026"
                        />
                      </div>
                      <div>
                        <label htmlFor={`proj-sub-${idx}`} className="mb-1 block text-xs font-medium">
                          Hackathon / Recognition Subtitle
                        </label>
                        <input
                          id={`proj-sub-${idx}`}
                          type="text"
                          value={proj.subtitle || ""}
                          onChange={(e) => updateProjectField(idx, "subtitle", e.target.value)}
                          className="field-input"
                        />
                      </div>
                      <div>
                        <label htmlFor={`proj-stack-${idx}`} className="mb-1 block text-xs font-medium">
                          Tech Stack (comma separated)
                        </label>
                        <CommaListInput
                          id={`proj-stack-${idx}`}
                          items={proj.techStack || []}
                          onItemsChange={(nextItems) =>
                            updateProjectField(idx, "techStack", nextItems)
                          }
                          className="field-input"
                        />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                        <label htmlFor={`proj-bullets-${idx}`} className="block text-xs font-medium">
                          Bullets (one per line; supports • GitHub and • Live Demo)
                        </label>
                        <button
                          type="button"
                          onClick={() => handleGenerateProjectBullets(idx)}
                          disabled={aiBusy === `proj-${idx}` || !String(proj.link || "").trim()}
                          title={
                            String(proj.link || "").trim()
                              ? "Fetch repo details and write 2 ATS bullets with AI"
                              : "Paste a GitHub Repository URL below first"
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-contrast)] disabled:opacity-50"
                        >
                          <Wand2 className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {aiBusy === `proj-${idx}`
                              ? "Reading GitHub..."
                              : "AI 2 Bullets from GitHub"}
                          </span>
                        </button>
                      </div>
                      <textarea
                        id={`proj-bullets-${idx}`}
                        rows={3}
                        value={(proj.bullets || []).join("\n")}
                        onChange={(e) =>
                          updateProjectField(idx, "bullets", e.target.value.split("\n"))
                        }
                        className="field-input min-h-20 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label htmlFor={`proj-link-${idx}`} className="mb-1 block text-xs font-medium">
                          GitHub Repository URL
                        </label>
                        <input
                          id={`proj-link-${idx}`}
                          type="text"
                          value={proj.link || ""}
                          onChange={(e) => updateProjectField(idx, "link", e.target.value)}
                          className="field-input text-xs"
                          placeholder="https://github.com/username/repo"
                        />
                      </div>
                      <div>
                        <label htmlFor={`proj-demo-${idx}`} className="mb-1 block text-xs font-medium">
                          Live Demo URL
                        </label>
                        <input
                          id={`proj-demo-${idx}`}
                          type="text"
                          value={proj.demoLink || ""}
                          onChange={(e) => updateProjectField(idx, "demoLink", e.target.value)}
                          className="field-input text-xs"
                          placeholder="https://kuvalesh.netlify.app"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            projects: prev.projects.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-xs font-medium text-[var(--danger)] hover:underline"
                      >
                        Remove Project
                      </button>
                    </div>
                  </fieldset>
                ))}
              </div>
            )}

            {activeSection === "skills" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold">Categorized Skills</h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleSuggestSkills}
                      disabled={aiBusy === "skills"}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-contrast)] disabled:opacity-60"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {aiBusy === "skills" ? "Suggesting..." : "Suggest ATS Skills"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResume((prev) => ({
                          ...prev,
                          skills: [...prev.skills, { category: "Tools", items: [] }],
                        }));
                        scrollNewItemIntoView("[data-skill-group]");
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Group</span>
                    </button>
                  </div>
                </div>

                {resume.skills.map((group, idx) => (
                  <div
                    key={idx}
                    data-skill-group
                    className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        aria-label={`Skill group ${idx + 1} category`}
                        type="text"
                        value={group.category || ""}
                        onChange={(e) =>
                          setResume((prev) => {
                            const next = [...prev.skills];
                            next[idx] = { ...next[idx], category: e.target.value };
                            return { ...prev, skills: next };
                          })
                        }
                        className="field-input font-semibold"
                        placeholder="Category name"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            skills: prev.skills.filter((_, i) => i !== idx),
                          }))
                        }
                        aria-label={`Remove skill group ${group.category || idx + 1}`}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div>
                      <label
                        htmlFor={`skills-items-${idx}`}
                        className="mb-1 block text-xs text-[var(--text-secondary)]"
                      >
                        Skills (comma separated)
                      </label>
                      <CommaListInput
                        id={`skills-items-${idx}`}
                        items={group.items || []}
                        onItemsChange={(nextItems) =>
                          setResume((prev) => {
                            const next = [...prev.skills];
                            next[idx] = {
                              ...next[idx],
                              items: nextItems,
                            };
                            return { ...prev, skills: next };
                          })
                        }
                        className="field-input"
                        placeholder="Python, FastAPI, React, Node.js, MongoDB"
                      />
                    </div>
                  </div>
                ))}

                {suggestedSkills.length > 0 && (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--brand-soft)] p-3">
                    <div className="text-xs font-semibold text-[var(--brand)]">
                      Additional High-Value ATS Keywords (Click to add)
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {suggestedSkills.map((kw) => (
                        <button
                          key={kw}
                          type="button"
                          onClick={() => {
                            setResume((prev) => {
                              const skills = prev.skills.length
                                ? [...prev.skills]
                                : [{ category: "Core Skills", items: [] }];
                              const items = skills[0].items || [];
                              if (!items.includes(kw)) {
                                skills[0] = { ...skills[0], items: [...items, kw] };
                              }
                              return { ...prev, skills };
                            });
                            setSuggestedSkills((prev) => prev.filter((item) => item !== kw));
                          }}
                          className="rounded-full border border-[var(--brand)] bg-[var(--bg-surface)] px-2.5 py-0.5 text-xs font-medium text-[var(--brand)] hover:bg-[var(--brand)] hover:text-[var(--brand-contrast)]"
                        >
                          + {kw}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeSection === "education" && (
              <div className="space-y-6">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Education</h2>
                    <button
                      type="button"
                      onClick={() =>
                        setResume((prev) => ({
                          ...prev,
                          education: [
                            ...prev.education,
                            {
                              school: "",
                              degree: "",
                              field: "",
                              startDate: "",
                              endDate: "",
                              gpa: "",
                              highlights: [],
                            },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Education</span>
                    </button>
                  </div>

                  {resume.education.map((ed, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:grid-cols-2"
                    >
                      <input
                        aria-label={`School ${idx + 1}`}
                        type="text"
                        value={ed.school}
                        onChange={(e) => updateEducationField(idx, "school", e.target.value)}
                        className="field-input"
                        placeholder="University / Institute"
                      />
                      <input
                        aria-label={`Degree ${idx + 1}`}
                        type="text"
                        value={ed.degree}
                        onChange={(e) => updateEducationField(idx, "degree", e.target.value)}
                        className="field-input"
                        placeholder="B.E. Information Science"
                      />
                      <input
                        aria-label={`Field of study ${idx + 1}`}
                        type="text"
                        value={ed.field}
                        onChange={(e) => updateEducationField(idx, "field", e.target.value)}
                        className="field-input"
                        placeholder="Field (optional if in degree)"
                      />
                      <div className="flex gap-2">
                        <input
                          aria-label={`Start year ${idx + 1}`}
                          type="text"
                          value={ed.startDate}
                          onChange={(e) => updateEducationField(idx, "startDate", e.target.value)}
                          className="field-input"
                          placeholder="2023"
                        />
                        <input
                          aria-label={`End year ${idx + 1}`}
                          type="text"
                          value={ed.endDate}
                          onChange={(e) => updateEducationField(idx, "endDate", e.target.value)}
                          className="field-input"
                          placeholder="2027"
                        />
                      </div>
                      <input
                        aria-label={`GPA ${idx + 1}`}
                        type="text"
                        value={ed.gpa || ""}
                        onChange={(e) => updateEducationField(idx, "gpa", e.target.value)}
                        className="field-input"
                        placeholder="GPA (optional)"
                      />
                      <div className="flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setResume((prev) => ({
                              ...prev,
                              education: prev.education.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-xs font-medium text-[var(--danger)] hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Certifications</h2>
                    <button
                      type="button"
                      onClick={() =>
                        setResume((prev) => ({
                          ...prev,
                          certifications: [
                            ...(prev.certifications || []),
                            { name: "", issuer: "", date: "" },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--brand)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add Certification</span>
                    </button>
                  </div>

                  {(resume.certifications || []).map((cert, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 sm:grid-cols-3"
                    >
                      <input
                        aria-label={`Certification name ${idx + 1}`}
                        type="text"
                        value={cert.name}
                        onChange={(e) =>
                          setResume((prev) => {
                            const next = [...(prev.certifications || [])];
                            next[idx] = { ...next[idx], name: e.target.value };
                            return { ...prev, certifications: next };
                          })
                        }
                        className="field-input"
                        placeholder="Certification Name"
                      />
                      <input
                        aria-label={`Certification issuer ${idx + 1}`}
                        type="text"
                        value={cert.issuer}
                        onChange={(e) =>
                          setResume((prev) => {
                            const next = [...(prev.certifications || [])];
                            next[idx] = { ...next[idx], issuer: e.target.value };
                            return { ...prev, certifications: next };
                          })
                        }
                        className="field-input"
                        placeholder="Issuer"
                      />
                      <div className="flex gap-2">
                        <input
                          aria-label={`Certification date ${idx + 1}`}
                          type="text"
                          value={cert.date}
                          onChange={(e) =>
                            setResume((prev) => {
                              const next = [...(prev.certifications || [])];
                              next[idx] = { ...next[idx], date: e.target.value };
                              return { ...prev, certifications: next };
                            })
                          }
                          className="field-input"
                          placeholder="2025"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setResume((prev) => ({
                              ...prev,
                              certifications: prev.certifications.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove certification"
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="space-y-3">
                  <div>
                    <label htmlFor="ach-heading" className="mb-1 block text-xs font-semibold">
                      Achievements Section Heading
                    </label>
                    <input
                      id="ach-heading"
                      type="text"
                      value={resume.achievementsTitle || "PUBLICATIONS & ACHIEVEMENTS"}
                      onChange={(e) =>
                        setResume((prev) => ({ ...prev, achievementsTitle: e.target.value }))
                      }
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="ach-items" className="mb-1 block text-xs font-semibold">
                      Publications, Hackathons &amp; Achievements (one per line)
                    </label>
                    <textarea
                      id="ach-items"
                      rows={5}
                      value={(resume.achievements || []).join("\n")}
                      onChange={(e) =>
                        setResume((prev) => ({
                          ...prev,
                          achievements: e.target.value.split("\n"),
                        }))
                      }
                      className="field-input min-h-28 text-xs"
                      placeholder="IEEE paper, hackathon shortlists, scholarships, GATE / competitions..."
                    />
                  </div>
                  <div>
                    <label htmlFor="lang-items" className="mb-1 block text-xs font-semibold">
                      Languages (one per line, e.g. Kannada (Native), English (Fluent))
                    </label>
                    <textarea
                      id="lang-items"
                      rows={3}
                      value={(resume.languages || []).join("\n")}
                      onChange={(e) =>
                        setResume((prev) => ({
                          ...prev,
                          languages: e.target.value.split("\n"),
                        }))
                      }
                      className="field-input min-h-20 text-xs"
                      placeholder="Kannada (Native)&#10;English (Fluent)&#10;Hindi"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeSection === "review" && (
              <div className="space-y-6">
                <div>
                  <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
                    <Palette className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
                    <span>Choose Resume Template (5 Layouts)</span>
                  </h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {TEMPLATES.map((tpl) => {
                      const active = resume.template === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setResume((prev) => ({ ...prev, template: tpl.id }))}
                          aria-pressed={active}
                          className={`rounded-xl border p-3.5 text-left transition-colors ${
                            active
                              ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-bold">{tpl.name}</span>
                            {active && (
                              <CheckCircle2 className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
                            )}
                          </div>
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {tpl.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label htmlFor="resume-font-size-slider" className="text-sm font-semibold">
                        Resume Font Size
                      </label>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Adjust text scale across the live preview and exported PDF (80% – 125%).
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--brand)]">
                        {currentFontSize}%
                      </span>
                      {currentFontSize !== 100 && (
                        <button
                          type="button"
                          onClick={() => setResumeFontSize(100)}
                          className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    id="resume-font-size-slider"
                    type="range"
                    min={80}
                    max={125}
                    step={5}
                    value={currentFontSize}
                    aria-valuetext={`${currentFontSize}%`}
                    onChange={(e) => setResumeFontSize(e.target.value)}
                    className="resume-range-slider"
                    style={{
                      "--attr-min": 80,
                      "--attr-max": 125,
                      "--control-value": currentFontSize,
                    }}
                  />

                  <div className="flex flex-wrap gap-2">
                    {FONT_SIZE_PRESETS.map((preset) => {
                      const active = currentFontSize === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => setResumeFontSize(preset.value)}
                          aria-pressed={active}
                          className={`rounded-full border px-3 py-1 text-xs font-medium ${
                            active
                              ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          {preset.label} ({preset.value}%)
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold">Section Order</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Customize the order sections appear on your resume and exported PDF.
                      </p>
                    </div>
                    {Array.isArray(resume.sectionOrder) && resume.sectionOrder.length > 0 && (
                      <button
                        type="button"
                        onClick={resetSectionOrder}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>Reset Default</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {SECTION_ORDER_PRESETS.map((preset) => {
                      const active =
                        JSON.stringify(currentSectionOrder) === JSON.stringify(preset.order);
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applySectionPreset(preset.order, preset.label)}
                          aria-pressed={active}
                          className={`rounded-full border px-3 py-1 text-xs font-medium ${
                            active
                              ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {resume.template === "modern" && (
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      In Modern Two-Column, Skills/Education/Certifications/Languages order
                      inside the sidebar and Summary/Experience/Projects/Achievements order inside
                      the main column.
                    </p>
                  )}

                  <p role="status" className="visually-hidden">
                    {reorderStatus}
                  </p>

                  <ol className="space-y-1.5">
                    {currentSectionOrder.map((secId, idx) => {
                      const meta = SECTION_ORDER_META[secId] || { id: secId, label: secId };
                      const populated = hasSectionContent(secId);
                      const isFirst = idx === 0;
                      const isLast = idx === currentSectionOrder.length - 1;
                      return (
                        <li
                          key={secId}
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
                        >
                          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-muted)] text-xs font-bold text-[var(--text-secondary)]">
                            {idx + 1}
                          </span>
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                              {meta.label}
                            </span>
                            {!populated && (
                              <span className="shrink-0 rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                                Empty
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              ref={(el) => {
                                sectionBtnRefs.current[`${secId}-up`] = el;
                              }}
                              type="button"
                              disabled={isFirst}
                              onClick={() => moveSection(idx, -1)}
                              aria-label={`Move ${meta.label} up`}
                              title="Move up"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              ref={(el) => {
                                sectionBtnRefs.current[`${secId}-down`] = el;
                              }}
                              type="button"
                              disabled={isLast}
                              onClick={() => moveSection(idx, 1)}
                              aria-label={`Move ${meta.label} down`}
                              title="Move down"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <div>
                  <h2 className="mb-2 text-sm font-semibold">Accent Color</h2>
                  <div className="flex flex-wrap gap-2">
                    {ACCENT_COLORS.map((c) => {
                      const active = resume.accentColor === c.value;
                      return (
                        <button
                          key={c.value}
                          type="button"
                          onClick={() =>
                            setResume((prev) => ({ ...prev, accentColor: c.value }))
                          }
                          aria-pressed={active}
                          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${
                            active
                              ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: c.value }}
                            aria-hidden="true"
                          />
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <label htmlFor="resume-font-size-slider" className="text-sm font-semibold">
                        Resume Font Size
                      </label>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Adjust text scale across the live preview and exported PDF (80% – 125%).
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--brand)]">
                        {currentFontSize}%
                      </span>
                      {currentFontSize !== 100 && (
                        <button
                          type="button"
                          onClick={() => setResumeFontSize(100)}
                          className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>

                  <input
                    id="resume-font-size-slider"
                    type="range"
                    min={80}
                    max={125}
                    step={5}
                    value={currentFontSize}
                    aria-valuetext={`${currentFontSize}%`}
                    onChange={(e) => setResumeFontSize(e.target.value)}
                    className="resume-range-slider"
                    style={{
                      "--attr-min": 80,
                      "--attr-max": 125,
                      "--control-value": currentFontSize,
                    }}
                  />

                  <div className="flex flex-wrap gap-2">
                    {FONT_SIZE_PRESETS.map((preset) => {
                      const active = currentFontSize === preset.value;
                      return (
                        <button
                          key={preset.value}
                          type="button"
                          onClick={() => setResumeFontSize(preset.value)}
                          aria-pressed={active}
                          className={`rounded-full border px-3 py-1 text-xs font-medium ${
                            active
                              ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          {preset.label} ({preset.value}%)
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold">Section Order</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Customize the order sections appear on your resume and exported PDF.
                      </p>
                    </div>
                    {Array.isArray(resume.sectionOrder) && resume.sectionOrder.length > 0 && (
                      <button
                        type="button"
                        onClick={resetSectionOrder}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline underline-offset-2"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        <span>Reset Default</span>
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {SECTION_ORDER_PRESETS.map((preset) => {
                      const active =
                        JSON.stringify(currentSectionOrder) === JSON.stringify(preset.order);
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => applySectionPreset(preset.order, preset.label)}
                          aria-pressed={active}
                          className={`rounded-full border px-3 py-1 text-xs font-medium ${
                            active
                              ? "border-[var(--brand)] bg-[var(--brand-soft)] text-[var(--brand)]"
                              : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]"
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  {resume.template === "modern" && (
                    <p className="text-[11px] text-[var(--text-secondary)]">
                      In Modern Two-Column, Skills/Education/Certifications/Languages order
                      inside the sidebar and Summary/Experience/Projects/Achievements order inside
                      the main column.
                    </p>
                  )}

                  <p role="status" className="visually-hidden">
                    {reorderStatus}
                  </p>

                  <ol className="space-y-1.5">
                    {currentSectionOrder.map((secId, idx) => {
                      const meta = SECTION_ORDER_META[secId] || { id: secId, label: secId };
                      const populated = hasSectionContent(secId);
                      const isFirst = idx === 0;
                      const isLast = idx === currentSectionOrder.length - 1;
                      return (
                        <li
                          key={secId}
                          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
                        >
                          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--bg-muted)] text-xs font-bold text-[var(--text-secondary)]">
                            {idx + 1}
                          </span>
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="truncate text-xs font-semibold text-[var(--text-primary)]">
                              {meta.label}
                            </span>
                            {!populated && (
                              <span className="shrink-0 rounded-full bg-[var(--bg-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                                Empty
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              ref={(el) => {
                                sectionBtnRefs.current[`${secId}-up`] = el;
                              }}
                              type="button"
                              disabled={isFirst}
                              onClick={() => moveSection(idx, -1)}
                              aria-label={`Move ${meta.label} up`}
                              title="Move up"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              ref={(el) => {
                                sectionBtnRefs.current[`${secId}-down`] = el;
                              }}
                              type="button"
                              disabled={isLast}
                              onClick={() => moveSection(idx, 1)}
                              aria-label={`Move ${meta.label} down`}
                              title="Move down"
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:opacity-35"
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>

                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold">AI Resume Score</h2>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Evaluates Relevance, Readability, Structure, and Completeness with AI.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleScoreResume}
                      disabled={aiBusy === "score"}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--brand)] px-3.5 py-2 text-xs font-semibold text-[var(--brand-contrast)] disabled:opacity-60"
                    >
                      <Award className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {aiBusy === "score" ? "Evaluating..." : "Run 4-Axis Score"}
                      </span>
                    </button>
                  </div>

                  {typeof resume.aiScore?.overall === "number" && (
                    <div className="mt-4 space-y-4">
                      <div className="flex items-center gap-4 rounded-xl bg-[var(--bg-surface)] p-4 border border-[var(--border-subtle)]">
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-2xl font-extrabold text-[var(--brand)]">
                          {resume.aiScore.overall}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)]">
                          <div className="text-sm font-bold text-[var(--text-primary)]">
                            Overall ATS Readiness Score ({resume.aiScore.overall}/100)
                          </div>
                          {resume.aiScore.summaryNote && (
                            <p className="mt-1">{resume.aiScore.summaryNote}</p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        {[
                          ["Relevance", resume.aiScore.relevance],
                          ["Readability", resume.aiScore.readability],
                          ["Structure", resume.aiScore.structure],
                          ["Completeness", resume.aiScore.completeness],
                        ].map(([label, val]) => (
                          <div
                            key={label}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3"
                          >
                            <div className="flex items-center justify-between text-xs font-semibold">
                              <label htmlFor={`score-${label}`}>{label}</label>
                              <span>{val ?? 0}%</span>
                            </div>
                            <progress
                              id={`score-${label}`}
                              value={val ?? 0}
                              max={100}
                              className="mt-2 h-2 w-full"
                            />
                          </div>
                        ))}
                      </div>

                      {resume.aiScore.strengths?.length > 0 && (
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--success)]">
                            Key Strengths
                          </h3>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs">
                            {resume.aiScore.strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {resume.aiScore.improvements?.length > 0 && (
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--warning)]">
                            Prioritized Improvements
                          </h3>
                          <ul className="mt-2 space-y-2">
                            {resume.aiScore.improvements.map((imp, i) => (
                              <li
                                key={i}
                                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
                              >
                                <span className="font-bold">
                                  [{imp.priority}] {imp.area}:
                                </span>{" "}
                                {imp.suggestion}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="flex flex-col overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] lg:col-span-6 lg:min-h-0">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 rounded-t-2xl">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Live A4 Preview —{" "}
              <strong className="text-[var(--text-primary)] uppercase">
                {resume.template}
              </strong>
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1" role="group" aria-label="Resume font size">
                <button
                  type="button"
                  onClick={() => setResumeFontSize(currentFontSize - 5)}
                  disabled={currentFontSize <= 80}
                  aria-label="Decrease resume font size"
                  title="Decrease font size"
                  className="rounded-md border border-[var(--border-subtle)] px-2 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] disabled:opacity-40"
                >
                  A-
                </button>
                <span className="min-w-10 text-center text-xs font-semibold text-[var(--text-primary)]">
                  {currentFontSize}%
                </span>
                <button
                  type="button"
                  onClick={() => setResumeFontSize(currentFontSize + 5)}
                  disabled={currentFontSize >= 125}
                  aria-label="Increase resume font size"
                  title="Increase font size"
                  className="rounded-md border border-[var(--border-subtle)] px-2 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] disabled:opacity-40"
                >
                  A+
                </button>
              </div>
              <div className="flex items-center gap-1 border-l border-[var(--border-subtle)] pl-2.5">
                {[0.75, 0.85, 1].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setPreviewZoom(z)}
                    aria-pressed={previewZoom === z}
                    className={`rounded-md px-2 py-1 text-xs font-medium ${
                      previewZoom === z
                        ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-muted)]"
                    }`}
                  >
                    {Math.round(z * 100)}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="desktop-scroll-pane overflow-x-auto p-4 sm:p-6 lg:min-h-0 lg:flex-1">
            <div
              className="origin-top transition-transform"
              style={{
                transform: `scale(${previewZoom})`,
                width: `${100 / previewZoom}%`,
              }}
            >
              <ResumePreview resume={resume} />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

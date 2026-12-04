import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, PlusCircle, Sparkles, Target } from "lucide-react";
import { aiApi, resumeApi } from "../services/api";

export default function MatcherPage() {
  const [resumes, setResumes] = useState([]);
  const [selectedId, setSelectedId] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    resumeApi
      .list()
      .then((data) => {
        const list = data.resumes || [];
        setResumes(list);
        if (list.length) {
          setSelectedId(list[0]._id);
          if (list[0].lastJobMatch?.jobDescription) {
            setJobTitle(list[0].lastJobMatch.jobTitle || "");
            setCompany(list[0].lastJobMatch.company || "");
            setJobDescription(list[0].lastJobMatch.jobDescription || "");
            setResult(list[0].lastJobMatch);
          }
        }
      })
      .catch((err) => setError(err.message));
  }, []);

  const selectedResume = resumes.find((r) => r._id === selectedId);

  const handleAnalyze = async (e) => {
    e.preventDefault();
    if (!selectedId) {
      setError("Create or select a resume first.");
      return;
    }
    setAnalyzing(true);
    setError("");
    setStatus("");
    try {
      const match = await aiApi.matchJobDescription({
        resumeId: selectedId,
        jobTitle,
        company,
        jobDescription,
      });
      setResult(match);
      setResumes((prev) =>
        prev.map((r) => (r._id === selectedId ? { ...r, lastJobMatch: match } : r))
      );
      setStatus(`Job match completed (${match.matchScore}% alignment).`);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddMissingKeyword = async (keyword) => {
    if (!selectedResume) return;
    setApplying(true);
    setError("");
    try {
      const skills = selectedResume.skills?.length
        ? [...selectedResume.skills]
        : [{ category: "Core Skills", items: [] }];
      const items = skills[0].items || [];
      if (!items.includes(keyword)) {
        skills[0] = { ...skills[0], items: [...items, keyword] };
      }
      const { resume: updated } = await resumeApi.update(selectedResume._id, { skills });
      setResumes((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
      setResult((prev) =>
        prev
          ? {
              ...prev,
              matchedKeywords: [...(prev.matchedKeywords || []), keyword],
              missingKeywords: (prev.missingKeywords || []).filter((k) => k !== keyword),
            }
          : prev
      );
      setStatus(`Added "${keyword}" to ${updated.title}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setApplying(false);
    }
  };

  const handleApplyTailoredSummary = async () => {
    if (!selectedResume || !result?.tailoredSummary) return;
    setApplying(true);
    setError("");
    try {
      const { resume: updated } = await resumeApi.update(selectedResume._id, {
        summary: result.tailoredSummary,
      });
      setResumes((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
      setStatus(`Applied tailored summary to "${updated.title}".`);
    } catch (err) {
      setError(err.message);
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Job Description Matcher
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Compare your resume against any job posting to uncover missing ATS keywords and
          tailor your summary with AI.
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleAnalyze}
          className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5"
        >
          <div>
            <label htmlFor="match-resume" className="mb-1 block text-xs font-semibold">
              Select Saved Resume
            </label>
            <select
              id="match-resume"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="field-input"
              required
            >
              {resumes.length === 0 ? (
                <option value="">No resumes available — create one first</option>
              ) : (
                resumes.map((r) => (
                  <option key={r._id} value={r._id}>
                    {r.title} ({r.targetRole || "General"})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="match-title" className="mb-1 block text-xs font-semibold">
                Job Title
              </label>
              <input
                id="match-title"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="field-input"
                placeholder="Senior Backend Engineer"
              />
            </div>
            <div>
              <label htmlFor="match-company" className="mb-1 block text-xs font-semibold">
                Company
              </label>
              <input
                id="match-company"
                type="text"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="field-input"
                placeholder="Acme Labs"
              />
            </div>
          </div>

          <div>
            <label htmlFor="match-jd" className="mb-1 block text-xs font-semibold">
              Job Description <span aria-hidden="true">*</span>
            </label>
            <textarea
              id="match-jd"
              rows={11}
              required
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              className="field-input min-h-60 text-sm"
              placeholder="Paste the full responsibilities, required skills, and preferred qualifications..."
            />
          </div>

          <button
            type="submit"
            disabled={analyzing || resumes.length === 0}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-contrast)] hover:bg-[var(--brand-hover)] disabled:opacity-60"
          >
            <Target className="h-4 w-4" aria-hidden="true" />
            <span>{analyzing ? "Matching Keywords..." : "Analyze Match"}</span>
          </button>
        </form>

        <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          {!result ? (
            <div className="flex h-full min-h-72 flex-col items-center justify-center text-center">
              <Sparkles className="h-8 w-8 text-[var(--brand)]" aria-hidden="true" />
              <h2 className="mt-3 text-base font-semibold">Ready to inspect keyword alignment</h2>
              <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
                Paste a job description on the left to compute match percentage, matched
                keywords, missing skills, and a tailored ATS summary.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                <div>
                  <h2 className="text-base font-bold">
                    {result.jobTitle || "Role Alignment"}
                    {result.company ? ` — ${result.company}` : ""}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Hybrid keyword + semantic AI evaluation
                  </p>
                </div>
                <div className="rounded-xl bg-[var(--brand-soft)] px-4 py-2 text-center">
                  <div className="text-2xl font-extrabold text-[var(--brand)]">
                    {result.matchScore}%
                  </div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--brand)]">
                    Match Score
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--success)]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Matched Keywords ({result.matchedKeywords?.length || 0})</span>
                  </h3>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {(result.matchedKeywords || []).map((kw) => (
                      <span
                        key={kw}
                        className="rounded-full bg-[var(--success-soft)] px-2.5 py-1 text-xs font-medium text-[var(--success)]"
                      >
                        ✓ {kw}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] p-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[var(--warning)]">
                    <AlertCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Missing Keywords ({result.missingKeywords?.length || 0})</span>
                  </h3>
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Click any honest skill you know to add it directly to your resume.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {(result.missingKeywords || []).map((kw) => (
                      <button
                        key={kw}
                        type="button"
                        disabled={applying}
                        onClick={() => handleAddMissingKeyword(kw)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--warning)] bg-[var(--warning-soft)] px-2.5 py-1 text-xs font-medium text-[var(--warning)] hover:opacity-85"
                      >
                        <PlusCircle className="h-3 w-3" aria-hidden="true" />
                        <span>{kw}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {result.recommendations?.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
                    Tailoring Recommendations
                  </h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
                    {result.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.tailoredSummary && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--brand)]">
                      Tailored Summary for This Role
                    </h3>
                    <button
                      type="button"
                      disabled={applying}
                      onClick={handleApplyTailoredSummary}
                      className="rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-contrast)] disabled:opacity-60"
                    >
                      Apply to Resume
                    </button>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed">{result.tailoredSummary}</p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Mail,
  Save,
  Trash2,
  Wand2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { aiApi, coverLetterApi, resumeApi } from "../services/api";
import { ConfirmDialog } from "../components/ConfirmDialog";

export default function CoverLettersPage() {
  const { user } = useAuth();
  const [resumes, setResumes] = useState([]);
  const [letters, setLetters] = useState([]);
  const [activeId, setActiveId] = useState(null);

  const [resumeId, setResumeId] = useState("");
  const [title, setTitle] = useState("New Cover Letter");
  const [companyName, setCompanyName] = useState("");
  const [hiringManager, setHiringManager] = useState("Hiring Manager");
  const [jobTitle, setJobTitle] = useState("");
  const [tone, setTone] = useState("professional");
  const [jobDescription, setJobDescription] = useState("");
  const [content, setContent] = useState("");

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [rData, cData] = await Promise.all([resumeApi.list(), coverLetterApi.list()]);
      const rList = rData.resumes || [];
      const cList = cData.coverLetters || [];
      setResumes(rList);
      setLetters(cList);
      if (rList.length) setResumeId((prev) => prev || rList[0]._id);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const selectLetter = (item) => {
    setActiveId(item._id);
    setResumeId(item.resume?._id || item.resume || "");
    setTitle(item.title || "");
    setCompanyName(item.companyName || "");
    setHiringManager(item.hiringManager || "Hiring Manager");
    setJobTitle(item.jobTitle || "");
    setTone(item.tone || "professional");
    setJobDescription(item.jobDescription || "");
    setContent(item.content || "");
  };

  const resetNew = () => {
    setActiveId(null);
    setTitle("New Cover Letter");
    setCompanyName("");
    setHiringManager("Hiring Manager");
    setJobTitle("");
    setTone("professional");
    setJobDescription("");
    setContent("");
  };

  const selectedResume = resumes.find((r) => r._id === resumeId);

  const buildSenderInfo = () => {
    const p = selectedResume?.personalInfo || {};
    return {
      fullName: p.fullName || user?.name || "",
      email: p.email || user?.email || "",
      phone: p.phone || "",
      location: p.location || "",
      linkedin: p.linkedin || "",
    };
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setGenerating(true);
    setError("");
    setStatus("");
    try {
      const res = await aiApi.generateCoverLetter({
        resumeId: resumeId || undefined,
        companyName,
        hiringManager,
        jobTitle,
        jobDescription,
        tone,
        save: false,
      });
      setContent(res.content || "");
      if (!activeId && (jobTitle || companyName)) {
        setTitle(`${jobTitle || "Cover Letter"}${companyName ? ` — ${companyName}` : ""}`);
      }
      setStatus(`Draft generated using ${res.model}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!content.trim()) {
      setError("Generate or write cover letter text before saving.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        title: title || "Cover Letter",
        resume: resumeId || null,
        companyName,
        hiringManager,
        jobTitle,
        jobDescription,
        tone,
        senderInfo: buildSenderInfo(),
        content,
      };
      if (activeId) {
        const { coverLetter } = await coverLetterApi.update(activeId, payload);
        setLetters((prev) => prev.map((l) => (l._id === coverLetter._id ? coverLetter : l)));
        setStatus("Cover letter updated.");
      } else {
        const { coverLetter } = await coverLetterApi.create(payload);
        setActiveId(coverLetter._id);
        setLetters((prev) => [coverLetter, ...prev]);
        setStatus("Cover letter saved.");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    if (!content.trim()) return;
    setExporting(true);
    setError("");
    try {
      await coverLetterApi.exportPdf({
        title,
        companyName,
        hiringManager,
        jobTitle,
        senderInfo: buildSenderInfo(),
        content,
      });
      setStatus("Cover letter PDF downloaded.");
    } catch (err) {
      setError(err.message);
    } finally {
      setExporting(false);
    }
  };

  const handleCopy = async () => {
    if (!content) return;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await coverLetterApi.remove(deleteTarget._id);
      setLetters((prev) => prev.filter((l) => l._id !== deleteTarget._id));
      if (activeId === deleteTarget._id) resetNew();
      setDeleteTarget(null);
      setStatus("Cover letter deleted.");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Cover Letter Studio
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Generate personalized cover letters from your saved resume + job description and
            export formatted PDFs.
          </p>
        </div>
        <button
          type="button"
          onClick={resetNew}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-semibold hover:bg-[var(--bg-muted)]"
        >
          <Mail className="h-4 w-4" aria-hidden="true" />
          <span>New Letter</span>
        </button>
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
        <aside className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-3">
          <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--text-secondary)]">
            Saved Letters ({letters.length})
          </h2>
          {letters.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">
              No saved cover letters yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {letters.map((item) => (
                <li
                  key={item._id}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                    activeId === item._id
                      ? "border-[var(--brand)] bg-[var(--brand-soft)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => selectLetter(item)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-xs font-bold">{item.title}</div>
                    <div className="truncate text-[11px] text-[var(--text-secondary)]">
                      {item.companyName || "General"}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete ${item.title}`}
                    className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <form
          onSubmit={handleGenerate}
          className="space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-4"
        >
          <div>
            <label htmlFor="cl-resume" className="mb-1 block text-xs font-semibold">
              Source Resume Context
            </label>
            <select
              id="cl-resume"
              value={resumeId}
              onChange={(e) => setResumeId(e.target.value)}
              className="field-input"
            >
              <option value="">Use basic profile</option>
              {resumes.map((r) => (
                <option key={r._id} value={r._id}>
                  {r.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cl-company" className="mb-1 block text-xs font-semibold">
              Company Name
            </label>
            <input
              id="cl-company"
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="field-input"
              placeholder="Stripe"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="cl-job" className="mb-1 block text-xs font-semibold">
                Job Title
              </label>
              <input
                id="cl-job"
                type="text"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
                className="field-input"
                placeholder="Software Engineer"
              />
            </div>
            <div>
              <label htmlFor="cl-tone" className="mb-1 block text-xs font-semibold">
                Tone
              </label>
              <select
                id="cl-tone"
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="field-input"
              >
                <option value="professional">Professional</option>
                <option value="enthusiastic">Enthusiastic</option>
                <option value="concise">Concise</option>
                <option value="executive">Executive</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="cl-hm" className="mb-1 block text-xs font-semibold">
              Hiring Manager
            </label>
            <input
              id="cl-hm"
              type="text"
              value={hiringManager}
              onChange={(e) => setHiringManager(e.target.value)}
              className="field-input"
            />
          </div>

          <div>
            <label htmlFor="cl-jd" className="mb-1 block text-xs font-semibold">
              Job Description
            </label>
            <textarea
              id="cl-jd"
              rows={6}
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
              className="field-input min-h-32 text-xs"
              placeholder="Paste role details so AI connects your exact achievements..."
            />
          </div>

          <button
            type="submit"
            disabled={generating}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-contrast)] hover:bg-[var(--brand-hover)] disabled:opacity-60"
          >
            <Wand2 className="h-4 w-4" aria-hidden="true" />
            <span>{generating ? "Writing Cover Letter..." : "Generate Cover Letter"}</span>
          </button>
        </form>

        <section className="flex flex-col space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="cl-title" className="visually-hidden">
              Cover letter title
            </label>
            <input
              id="cl-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="field-input max-w-xs font-semibold"
              placeholder="Cover letter title"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                disabled={!content}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-muted)] disabled:opacity-50"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[var(--success)]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-contrast)] disabled:opacity-60"
              >
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{saving ? "Saving..." : "Save"}</span>
              </button>
              <button
                type="button"
                onClick={handleExportPdf}
                disabled={exporting || !content}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--bg-muted)] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{exporting ? "PDF..." : "PDF"}</span>
              </button>
            </div>
          </div>

          <label htmlFor="cl-body" className="visually-hidden">
            Cover letter body
          </label>
          <textarea
            id="cl-body"
            rows={18}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="field-input min-h-96 flex-1 text-sm leading-relaxed"
            placeholder="Your generated or customized cover letter appears here..."
          />
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Cover Letter?"
        message={`Delete "${deleteTarget?.title || ""}" permanently?`}
      />
    </div>
  );
}

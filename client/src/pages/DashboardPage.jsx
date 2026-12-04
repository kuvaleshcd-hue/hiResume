import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Award,
  Copy,
  Download,
  Edit3,
  FilePlus2,
  FileText,
  Mail,
  Sparkles,
  Target,
  Trash2,
  Wand2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { aiApi, coverLetterApi, resumeApi } from "../services/api";
import {
  createEmptyResume,
  createSampleResume,
} from "../utils/resumeDefaults";
import { ConfirmDialog, ModalDialog } from "../components/ConfirmDialog";

export default function DashboardPage() {
  const { user, aiStatus } = useAuth();
  const navigate = useNavigate();

  const [resumes, setResumes] = useState([]);
  const [coverLetters, setCoverLetters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [draftModalOpen, setDraftModalOpen] = useState(false);
  const [draftRole, setDraftRole] = useState(user?.targetRole || "Full Stack AI Developer");
  const [draftLevel, setDraftLevel] = useState("early-career");
  const [draftGithub, setDraftGithub] = useState("");
  const [draftSkills, setDraftSkills] = useState("");
  const [draftNotes, setDraftNotes] = useState("");
  const [generatingDraft, setGeneratingDraft] = useState(false);
  const [exportingId, setExportingId] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [rData, cData] = await Promise.all([resumeApi.list(), coverLetterApi.list()]);
      setResumes(rData.resumes || []);
      setCoverLetters(cData.coverLetters || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateBlank = async () => {
    try {
      const { resume } = await resumeApi.create(createEmptyResume(user));
      navigate(`/builder/${resume._id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateSample = async () => {
    try {
      const { resume } = await resumeApi.create(createSampleResume(user));
      navigate(`/builder/${resume._id}`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleGenerateDraft = async (e) => {
    e.preventDefault();
    setGeneratingDraft(true);
    setError("");
    try {
      const { draft } = await aiApi.generateDraft({
        fullName: user?.name,
        targetRole: draftRole,
        experienceLevel: draftLevel,
        githubUrl: draftGithub,
        skillsHint: draftSkills,
        backgroundNotes: draftNotes,
      });

      const base = createEmptyResume(user);
      const { resume } = await resumeApi.create({
        ...base,
        title: `${draftRole || "AI"} Resume`,
        targetRole: draftRole,
        projectsTitle: draft.projectsTitle || base.projectsTitle,
        personalInfo: {
          ...base.personalInfo,
          headline: draft.headline || draftRole,
          location: draft.location || base.personalInfo.location,
          website: draft.website || base.personalInfo.website,
          github: draft.github || base.personalInfo.github,
        },
        summary: draft.summary || "",
        skills: draft.skills?.length ? draft.skills : base.skills,
        experience: draft.experience?.length ? draft.experience : base.experience,
        projects: draft.projects || [],
        education: draft.education?.length ? draft.education : base.education,
        achievements: draft.achievements || [],
      });
      setDraftModalOpen(false);
      navigate(`/builder/${resume._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setGeneratingDraft(false);
    }
  };

  const handleDuplicate = async (id) => {
    try {
      const { resume } = await resumeApi.duplicate(id);
      setResumes((prev) => [resume, ...prev]);
      setStatusMessage(`Duplicated "${resume.title}".`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleExportPdf = async (resume) => {
    setExportingId(resume._id);
    setError("");
    try {
      await resumeApi.exportPdf(resume);
      setStatusMessage(`Exported PDF for "${resume.title}".`);
    } catch (err) {
      setError(err.message);
    } finally {
      setExportingId("");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await resumeApi.remove(deleteTarget._id);
      setResumes((prev) => prev.filter((r) => r._id !== deleteTarget._id));
      setStatusMessage(`Deleted "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const scoredResumes = resumes.filter((r) => typeof r.aiScore?.overall === "number");
  const avgScore = scoredResumes.length
    ? Math.round(
        scoredResumes.reduce((sum, r) => sum + r.aiScore.overall, 0) / scoredResumes.length
      )
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            SmartResume AI Workspace
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Build ATS resumes, import GitHub projects, run AI reviews, match job
            descriptions, and export PDFs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setDraftModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-contrast)] shadow-sm hover:bg-[var(--brand-hover)]"
          >
            <Wand2 className="h-4 w-4" aria-hidden="true" />
            <span>AI Draft + GitHub</span>
          </button>
          <button
            type="button"
            onClick={handleCreateBlank}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--bg-muted)]"
          >
            <FilePlus2 className="h-4 w-4" aria-hidden="true" />
            <span>Blank</span>
          </button>
          <button
            type="button"
            onClick={handleCreateSample}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Sample</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-600/30 bg-[var(--success-soft)] px-4 py-2.5 text-sm font-medium text-[var(--success)]"
        >
          {statusMessage}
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

      <section
        aria-label="Workspace overview"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="surface-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Saved Resumes</span>
            <FileText className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold">{resumes.length}</div>
        </div>

        <div className="surface-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Avg AI Resume Score</span>
            <Award className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold">
            {avgScore !== null ? `${avgScore} / 100` : "—"}
          </div>
        </div>

        <div className="surface-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Cover Letters</span>
            <Mail className="h-4 w-4 text-[var(--brand)]" aria-hidden="true" />
          </div>
          <div className="mt-2 text-2xl font-bold">{coverLetters.length}</div>
        </div>

        <div className="surface-card rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
            <span>Active AI Model</span>
            <Sparkles className="h-4 w-4 text-[var(--warning)]" aria-hidden="true" />
          </div>
          <div className="mt-2 truncate text-lg font-bold">
            {aiStatus.defaultModel || user?.preferredModel || "llama-3.3-70b-versatile"}
          </div>
        </div>
      </section>

      <section aria-labelledby="resumes-heading" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="resumes-heading" className="text-lg font-semibold">
            Your Resumes
          </h2>
          <Link
            to="/matcher"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--brand)] hover:underline"
          >
            <Target className="h-4 w-4" aria-hidden="true" />
            <span>Open Job Description Matcher</span>
          </Link>
        </div>

        {loading ? (
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
            Loading your workspace...
          </div>
        ) : resumes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center">
            <h3 className="text-base font-semibold">No resumes created yet</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
              Let AI generate a draft from your GitHub profile and background notes, or
              start from scratch with a blank resume.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setDraftModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-contrast)]"
              >
                <Wand2 className="h-4 w-4" aria-hidden="true" />
                <span>AI Draft + GitHub</span>
              </button>
              <button
                type="button"
                onClick={handleCreateBlank}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--bg-muted)]"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>Blank Resume</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {resumes.map((resume) => (
              <article
                key={resume._id}
                className="surface-card flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm transition-shadow hover:shadow-md"
              >
                <div
                  className="h-1.5 w-full"
                  style={{ backgroundColor: resume.accentColor || "#1d4ed8" }}
                />
                <div className="flex-1 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-bold text-[var(--text-primary)]">
                        {resume.title}
                      </h3>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-secondary)]">
                        {resume.targetRole ||
                          resume.personalInfo?.headline ||
                          "General Resume"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-md bg-[var(--bg-muted)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      {resume.template}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
                    {typeof resume.aiScore?.overall === "number" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-soft)] px-2.5 py-1 font-semibold text-[var(--success)]">
                        <Award className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>AI Score: {resume.aiScore.overall}%</span>
                      </span>
                    )}
                    {typeof resume.lastJobMatch?.matchScore === "number" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-soft)] px-2.5 py-1 font-semibold text-[var(--brand)]">
                        <Target className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>JD Match: {resume.lastJobMatch.matchScore}%</span>
                      </span>
                    )}
                  </div>

                  <p className="mt-3 text-xs text-[var(--text-muted)]">
                    Updated {new Date(resume.updatedAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-2.5">
                  <Link
                    to={`/builder/${resume._id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--brand-soft)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </Link>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleDuplicate(resume._id)}
                      aria-label={`Duplicate ${resume.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)]"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportPdf(resume)}
                      disabled={exportingId === resume._id}
                      aria-label={`Download PDF for ${resume.title}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--text-primary)] disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{exportingId === resume._id ? "..." : "PDF"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(resume)}
                      aria-label={`Delete ${resume.title}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--danger)] hover:bg-[var(--danger-soft)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <ModalDialog
        open={draftModalOpen}
        onClose={() => !generatingDraft && setDraftModalOpen(false)}
        title="Generate AI Resume Draft (AI + GitHub)"
        lightDismiss={!generatingDraft}
      >
        <form onSubmit={handleGenerateDraft} className="space-y-4">
          <p className="text-xs text-[var(--text-secondary)]">
            Optionally link your GitHub username or URL so AI pulls your public
            repositories and crafts a complete ATS-Friendly resume.
          </p>

          <div>
            <label htmlFor="draft-role" className="mb-1 block text-sm font-medium">
              Target job title
            </label>
            <input
              id="draft-role"
              type="text"
              required
              autoFocus
              value={draftRole}
              onChange={(e) => setDraftRole(e.target.value)}
              className="field-input"
              placeholder="e.g. Full Stack AI Developer"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="draft-level" className="mb-1 block text-sm font-medium">
                Experience level
              </label>
              <select
                id="draft-level"
                value={draftLevel}
                onChange={(e) => setDraftLevel(e.target.value)}
                className="field-input"
              >
                <option value="fresher / entry-level">Fresher / Entry-Level</option>
                <option value="early-career (1-3 years)">Early Career (1–3 years)</option>
                <option value="mid-level (3-6 years)">Mid-Level (3–6 years)</option>
                <option value="senior / lead (6+ years)">Senior / Lead (6+ years)</option>
              </select>
            </div>

            <div>
              <label htmlFor="draft-github" className="mb-1 block text-sm font-medium">
                GitHub username or URL (optional)
              </label>
              <input
                id="draft-github"
                type="text"
                value={draftGithub}
                onChange={(e) => setDraftGithub(e.target.value)}
                className="field-input"
                placeholder="kuvaleshcd-hue"
              />
            </div>
          </div>

          <div>
            <label htmlFor="draft-skills" className="mb-1 block text-sm font-medium">
              Key skills or tech stack
            </label>
            <input
              id="draft-skills"
              type="text"
              value={draftSkills}
              onChange={(e) => setDraftSkills(e.target.value)}
              className="field-input"
              placeholder="Python, React, FastAPI, Node.js, MongoDB, Ollama"
            />
          </div>

          <div>
            <label htmlFor="draft-notes" className="mb-1 block text-sm font-medium">
              Background notes, projects, or achievements
            </label>
            <textarea
              id="draft-notes"
              rows={4}
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              className="field-input min-h-24"
              placeholder="B.E. Information Science, built speech/NLP pipelines, hackathon finalist, internships..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={generatingDraft}
              onClick={() => setDraftModalOpen(false)}
              className="rounded-lg border border-[var(--border-subtle)] px-4 py-2 text-sm font-medium hover:bg-[var(--bg-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={generatingDraft}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand)] px-4 py-2 text-sm font-semibold text-[var(--brand-contrast)] hover:bg-[var(--brand-hover)] disabled:opacity-60"
            >
              <Wand2 className="h-4 w-4" aria-hidden="true" />
              <span>{generatingDraft ? "Generating with AI..." : "Create Draft"}</span>
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Delete Resume?"
        message={`This permanently removes "${deleteTarget?.title || ""}" from your local MongoDB database.`}
      />
    </div>
  );
}

function normalizeUrl(raw = "") {
  const s = String(raw || "").trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

function renderRichText(text, fallbackLink, accent) {
  if (!text) return null;
  const parts = String(text).split(
    /(•\s*GitHub|•\s*Live Demo|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)]+)/gi
  );
  return parts.map((part, i) => {
    if (!part) return null;
    const trimmed = part.trim();
    if (/^•\s*GitHub$/i.test(trimmed)) {
      const href = fallbackLink
        ? normalizeUrl(fallbackLink)
        : "https://github.com/kuvaleshcd-hue";
      return (
        <span key={i}>
          •{" "}
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
            style={{ color: accent }}
          >
            GitHub
          </a>
        </span>
      );
    }
    if (/^•\s*Live Demo$/i.test(trimmed)) {
      return (
        <span key={i}>
          •{" "}
          <a
            href="https://kuvalesh.netlify.app"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
            style={{ color: accent }}
          >
            Live Demo
          </a>
        </span>
      );
    }
    const mdMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (mdMatch) {
      return (
        <a
          key={i}
          href={normalizeUrl(mdMatch[2])}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
          style={{ color: accent }}
        >
          {mdMatch[1]}
        </a>
      );
    }
    if (/^https?:\/\//i.test(trimmed)) {
      return (
        <a
          key={i}
          href={trimmed}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
          style={{ color: accent }}
        >
          {trimmed.replace(/^https?:\/\//, "").replace(/\/$/, "")}
        </a>
      );
    }
    return part;
  });
}

export default function ResumePreview({ resume }) {
  const template = resume?.template || "ats";
  const accent = /^#[0-9a-fA-F]{6}$/.test(resume?.accentColor || "")
    ? resume.accentColor
    : "#1d4ed8";
  const rawFontSize = Number(resume?.fontSize);
  const fontSizePct = Number.isFinite(rawFontSize)
    ? Math.min(125, Math.max(80, rawFontSize))
    : 100;
  const fontScale = fontSizePct / 100;
  const fs = (pt) => `${(pt * fontScale).toFixed(2)}pt`;
  const p = resume?.personalInfo || {};

  const contacts = [p.email, p.phone, p.location, p.linkedin, p.github, p.website]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

  const validSkills = (resume?.skills || []).filter(
    (g) => (g.items || []).filter(Boolean).length > 0
  );
  const validExp = (resume?.experience || []).filter((e) => e.role || e.company);
  const validProjects = (resume?.projects || []).filter((pr) => pr.name);
  const validEdu = (resume?.education || []).filter((ed) => ed.school || ed.degree);
  const validCerts = (resume?.certifications || []).filter((c) => c.name);
  const validAchievements = (resume?.achievements || []).filter(Boolean);
  const validLanguages = (resume?.languages || []).map((l) => String(l || "").trim()).filter(Boolean);

  const summaryHeading = resume?.summaryHeading || "PROFESSIONAL SUMMARY";
  const projectsTitle = resume?.projectsTitle || "PROJECTS";
  const achievementsTitle = resume?.achievementsTitle || "HONORS & ACHIEVEMENTS";

  const ExperienceSection = ({ headingStyle, showRule = false }) =>
    validExp.length > 0 ? (
      <section className="mb-2.5">
        <div className={showRule ? "mb-1" : ""}>
          <h2 style={headingStyle}>WORK EXPERIENCE</h2>
          {showRule && <div className="h-[1.2px] w-full bg-[#1e3a8a]" />}
        </div>
        <div className="mt-1 space-y-2">
          {validExp.map((exp, idx) => (
            <div key={idx}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-bold text-slate-900" style={{ fontSize: fs(9.2) }}>
                  {exp.company || exp.role}
                </div>
                <div className="font-medium text-slate-700" style={{ fontSize: fs(8.5) }}>
                  {[exp.startDate, exp.current ? "Present" : exp.endDate]
                    .filter(Boolean)
                    .join(" – ")}
                  {exp.location ? ` · ${exp.location}` : ""}
                </div>
              </div>
              {exp.role && exp.company && (
                <div className="italic text-slate-800" style={{ fontSize: fs(8.6) }}>
                  {exp.role}
                </div>
              )}
              {exp.subtitle && (
                <div className="italic text-slate-600" style={{ fontSize: fs(8.5) }}>
                  {exp.subtitle}
                </div>
              )}
              {(exp.bullets || []).filter(Boolean).length > 0 && (
                <ul
                  className="mt-0.5 list-disc space-y-0.5 pl-4 leading-snug text-slate-800"
                  style={{ fontSize: fs(8.7) }}
                >
                  {exp.bullets.filter(Boolean).map((b, i) => (
                    <li key={i}>
                      {renderRichText(b.replace(/^[•\-*]\s*/, ""), "", accent)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    ) : null;

  const ProjectsSection = ({ headingStyle, showRule = false }) =>
    validProjects.length > 0 ? (
      <section className="mb-2.5">
        <div className={showRule ? "mb-1" : ""}>
          <h2 style={headingStyle}>{projectsTitle}</h2>
          {showRule && <div className="h-[1.2px] w-full bg-[#1e3a8a]" />}
        </div>
        <div className="mt-1 space-y-2">
          {validProjects.map((pr, idx) => {
            const cleanName = pr.name.replace(/\s*\|\s*(GitHub|Live Demo)(\s*\|\s*(GitHub|Live Demo))?$/i, "");
            const hasGh = Boolean(pr.link || /GitHub/i.test(pr.name));
            const ghHref = pr.link ? normalizeUrl(pr.link) : "https://github.com/kuvaleshcd-hue";
            const hasDemo = Boolean(pr.demoLink || /Live Demo/i.test(pr.name));
            const demoHref = pr.demoLink ? normalizeUrl(pr.demoLink) : "https://kuvalesh.netlify.app";

            return (
              <div key={idx}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="font-bold text-slate-900" style={{ fontSize: fs(9.2) }}>
                    <span>{cleanName}</span>
                    {hasGh && (
                      <span className="font-normal text-slate-700">
                        {" | "}
                        <a
                          href={ghHref}
                          target="_blank"
                          rel="noreferrer"
                          className="font-normal underline underline-offset-2"
                          style={{ color: accent }}
                        >
                          GitHub
                        </a>
                      </span>
                    )}
                    {hasDemo && (
                      <span className="font-normal text-slate-700">
                        {" | "}
                        <a
                          href={demoHref}
                          target="_blank"
                          rel="noreferrer"
                          className="font-normal underline underline-offset-2"
                          style={{ color: accent }}
                        >
                          Live Demo
                        </a>
                      </span>
                    )}
                  </div>
                  {pr.date && (
                    <div className="font-medium text-slate-700" style={{ fontSize: fs(8.5) }}>
                      {pr.date}
                    </div>
                  )}
                </div>
                {pr.subtitle && (
                  <div className="italic text-slate-600" style={{ fontSize: fs(8.5) }}>
                    {pr.subtitle}
                  </div>
                )}
                {pr.description && (
                  <p className="mt-0.5 text-slate-700" style={{ fontSize: fs(8.7) }}>
                    {pr.description}
                  </p>
                )}
                {(pr.bullets || []).filter(Boolean).length > 0 && (
                  <ul
                    className="mt-0.5 list-disc space-y-0.5 pl-4 leading-snug text-slate-800"
                    style={{ fontSize: fs(8.7) }}
                  >
                    {pr.bullets.filter(Boolean).map((b, i) => (
                      <li key={i}>
                        {renderRichText(b.replace(/^[•\-*]\s*/, ""), pr.link, accent)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>
    ) : null;

  const EducationSection = ({ headingStyle, compact = false, showRule = false }) =>
    validEdu.length > 0 ? (
      <section className="mb-2.5">
        <div className={showRule ? "mb-1" : ""}>
          <h2 style={headingStyle}>EDUCATION</h2>
          {showRule && <div className="h-[1.2px] w-full bg-[#1e3a8a]" />}
        </div>
        <div className="mt-1 space-y-1.5">
          {validEdu.map((ed, idx) => (
            <div key={idx}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-bold text-slate-900" style={{ fontSize: fs(9.2) }}>
                  {ed.school || "Institution"}
                </div>
                <div className="font-medium text-slate-700" style={{ fontSize: fs(8.5) }}>
                  {[ed.startDate, ed.endDate].filter(Boolean).join(" – ")}
                </div>
              </div>
              <div className="italic text-slate-800" style={{ fontSize: fs(8.6) }}>
                {[ed.degree, ed.field].filter(Boolean).join(" in ") || "Degree"}
                {ed.gpa ? ` · GPA ${ed.gpa}` : ""}
              </div>
              {ed.location && (
                <div className="text-slate-600" style={{ fontSize: fs(8.4) }}>
                  {ed.location}
                </div>
              )}
              {(ed.highlights || []).filter(Boolean).length > 0 && (
                <ul className="mt-0.5 list-disc pl-4 text-slate-700" style={{ fontSize: fs(8.7) }}>
                  {ed.highlights.filter(Boolean).map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </div>
      </section>
    ) : null;

  const CertSection = ({ headingStyle, showRule = false }) =>
    validCerts.length > 0 ? (
      <section className="mb-2.5">
        <div className={showRule ? "mb-1" : ""}>
          <h2 style={headingStyle}>Certifications</h2>
          {showRule && <div className="h-[1.2px] w-full bg-[#1e3a8a]" />}
        </div>
        <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-800" style={{ fontSize: fs(8.7) }}>
          {validCerts.map((c, idx) => (
            <li key={idx}>
              <strong>{c.name}</strong>
              {c.issuer ? ` — ${c.issuer}` : ""}
              {c.date ? ` (${c.date})` : ""}
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  const AchievementsSection = ({ headingStyle, showRule = false }) =>
    validAchievements.length > 0 ? (
      <section className="mb-2.5">
        <div className={showRule ? "mb-1" : ""}>
          <h2 style={headingStyle}>{achievementsTitle}</h2>
          {showRule && <div className="h-[1.2px] w-full bg-[#1e3a8a]" />}
        </div>
        <ul
          className="mt-1 list-disc space-y-0.5 pl-4 leading-snug text-slate-800"
          style={{ fontSize: fs(8.7) }}
        >
          {validAchievements.map((a, idx) => (
            <li key={idx}>{renderRichText(a.replace(/^[•\-*]\s*/, ""), "", accent)}</li>
          ))}
        </ul>
      </section>
    ) : null;

  const LanguagesSection = ({ headingStyle, showRule = false }) =>
    validLanguages.length > 0 ? (
      <section className="mb-2.5">
        <div className={showRule ? "mb-1" : ""}>
          <h2 style={headingStyle}>LANGUAGES</h2>
          {showRule && <div className="h-[1.2px] w-full bg-[#1e3a8a]" />}
        </div>
        <ul
          className="mt-1 list-disc space-y-0.5 pl-4 leading-snug text-slate-800"
          style={{ fontSize: fs(8.7) }}
        >
          <li>{validLanguages.join(", ")}</li>
        </ul>
      </section>
    ) : null;

  const SkillsSection = ({ headingStyle, mode = "bullets", showRule = false }) =>
    validSkills.length > 0 ? (
      <section className="mb-2.5">
        <div className={showRule ? "mb-1" : ""}>
          <h2 style={headingStyle}>
            TECHNICAL SKILLS
          </h2>
          {showRule && <div className="h-[1.2px] w-full bg-[#1e3a8a]" />}
        </div>
        {mode === "table" ? (
          <table className="mt-1 w-full border-collapse" style={{ fontSize: fs(8.5) }}>
            <tbody>
              {validSkills.map((g, idx) => (
                <tr key={idx}>
                  <td className="w-36 border border-slate-300 bg-slate-50 px-2 py-0.5 font-bold text-slate-900">
                    {g.category || "Skills"}
                  </td>
                  <td className="border border-slate-300 px-2 py-0.5 text-slate-800">
                    {g.items.filter(Boolean).join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : mode === "bullets" ? (
          <ul
            className="mt-1 list-disc space-y-0.5 pl-4 leading-snug text-slate-800"
            style={{ fontSize: fs(8.7) }}
          >
            {validSkills.map((g, idx) => (
              <li key={idx}>
                <strong className="text-slate-900">{g.category || "Skills"}:</strong>{" "}
                {g.items.filter(Boolean).join(", ")}
              </li>
            ))}
          </ul>
        ) : mode === "inline" ? (
          <div className="space-y-1 text-slate-800" style={{ fontSize: fs(8.8) }}>
            {validSkills.map((g, idx) => (
              <div key={idx}>
                <strong className="text-slate-900">{g.category || "Skills"}:</strong>{" "}
                {g.items.filter(Boolean).join(", ")}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {validSkills.map((g, idx) => (
              <div key={idx}>
                <div className="mb-1 font-semibold text-slate-700" style={{ fontSize: fs(8.3) }}>
                  {g.category || "Skills"}
                </div>
                <div className="flex flex-wrap gap-1">
                  {g.items.filter(Boolean).map((item, i) => (
                    <span
                      key={i}
                      className="rounded border px-1.5 py-0.5 text-slate-800"
                      style={{
                        fontSize: fs(8),
                        borderColor: template === "bold" ? accent : "#cbd5e1",
                        backgroundColor: template === "modern" ? "#ffffff" : "#f8fafc",
                      }}
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    ) : null;

  if (template === "ats") {
    const headingStyle = {
      fontSize: fs(9.6),
      fontWeight: 800,
      textTransform: "uppercase",
      letterSpacing: "0.04em",
      color: accent,
      marginBottom: "2px",
    };

    const row1 = [];
    if (p.location) row1.push(<span key="loc">{p.location}</span>);
    if (p.phone) row1.push(<span key="phone">{p.phone}</span>);
    if (p.email) {
      row1.push(
        <a
          key="email"
          href={`mailto:${p.email}`}
          className="underline underline-offset-2"
          style={{ color: accent }}
        >
          {p.email}
        </a>
      );
    }

    const row2 = [];
    if (p.website) {
      row2.push(
        <a
          key="web"
          href={normalizeUrl(p.website)}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
          style={{ color: accent }}
        >
          {p.website.replace(/^https?:\/\//, "").replace(/\/$/, "")}
        </a>
      );
    }
    if (p.github) {
      const ghHref = p.github.includes("github.com/")
        ? normalizeUrl(p.github)
        : `https://github.com/${p.github.replace(/^GitHub:\s*/i, "")}`;
      const ghLabel = p.github.includes("github.com/")
        ? `GitHub: ${p.github.split("github.com/")[1]}`
        : p.github.startsWith("GitHub:")
        ? p.github
        : `GitHub: ${p.github}`;
      row2.push(
        <a
          key="gh"
          href={ghHref}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
          style={{ color: accent }}
        >
          {ghLabel}
        </a>
      );
    }
    if (p.linkedin) {
      row2.push(
        <a
          key="li"
          href={normalizeUrl(p.linkedin)}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2"
          style={{ color: accent }}
        >
          {p.linkedin}
        </a>
      );
    }

    return (
      <article
        className="paper-sheet mx-auto w-full max-w-[210mm] min-h-[297mm] p-6 shadow-lg sm:px-8 sm:py-6 leading-[1.35]"
        style={{ fontSize: fs(8.8) }}
      >
        <div className="mb-2 text-center">
          <div
            className="font-extrabold uppercase tracking-wide text-slate-950"
            style={{ fontSize: fs(17) }}
          >
            {p.fullName || "YOUR NAME"}
          </div>
          {row1.length > 0 && (
            <div
              className="mt-1 flex flex-wrap items-center justify-center gap-x-2 text-slate-800"
              style={{ fontSize: fs(8.8) }}
            >
              {row1.map((item, i) => (
                <span key={i} className="inline-flex items-center gap-2">
                  {i > 0 && <span className="text-slate-400">|</span>}
                  {item}
                </span>
              ))}
            </div>
          )}
          {row2.length > 0 && (
            <div
              className="mt-0.5 flex flex-wrap items-center justify-center gap-x-2 text-slate-800"
              style={{ fontSize: fs(8.8) }}
            >
              {row2.map((item, i) => (
                <span key={i} className="inline-flex items-center gap-2">
                  {i > 0 && <span className="text-slate-400">|</span>}
                  {item}
                </span>
              ))}
            </div>
          )}
        </div>

        {resume?.summary && (
          <section className="mb-2.5">
            <div className="mb-1">
              <h2 style={headingStyle}>{summaryHeading}</h2>
              <div className="h-[1.2px] w-full bg-[#1e3a8a]" />
            </div>
            <p
              className="mt-1 text-justify leading-relaxed text-slate-800"
              style={{ fontSize: fs(8.8) }}
            >
              {resume.summary}
            </p>
          </section>
        )}

        <EducationSection headingStyle={headingStyle} showRule />
        <SkillsSection headingStyle={headingStyle} mode="bullets" showRule />
        <ExperienceSection headingStyle={headingStyle} showRule />
        <ProjectsSection headingStyle={headingStyle} showRule />
        <AchievementsSection headingStyle={headingStyle} showRule />
        <LanguagesSection headingStyle={headingStyle} showRule />
      </article>
    );
  }

  if (template === "classic") {
    const headingStyle = {
      fontSize: fs(10.5),
      textTransform: "uppercase",
      letterSpacing: "0.08em",
      borderBottom: "1px solid #d1d5db",
      paddingBottom: "2px",
      marginBottom: "7px",
      color: accent,
      fontWeight: 700,
    };

    return (
      <article
        className="paper-sheet mx-auto w-full max-w-[210mm] min-h-[297mm] p-8 shadow-lg sm:p-10"
        style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
      >
        <div className="mb-4 border-b-2 border-slate-900 pb-3 text-center">
          <div className="font-bold leading-tight text-slate-950" style={{ fontSize: fs(22) }}>
            {p.fullName || "Your Name"}
          </div>
          {p.headline && (
            <div className="mt-1 italic text-slate-700" style={{ fontSize: fs(10.5) }}>
              {p.headline}
            </div>
          )}
          {contacts.length > 0 && (
            <div className="mt-1.5 text-slate-600" style={{ fontSize: fs(8.8) }}>
              {contacts.join(" · ")}
            </div>
          )}
        </div>

        {resume?.summary && (
          <section className="mb-3">
            <h2 style={headingStyle}>{summaryHeading}</h2>
            <p className="leading-relaxed text-slate-800" style={{ fontSize: fs(9.5) }}>
              {resume.summary}
            </p>
          </section>
        )}
        <ExperienceSection headingStyle={headingStyle} />
        <ProjectsSection headingStyle={headingStyle} />
        <SkillsSection headingStyle={headingStyle} mode="inline" />
        <EducationSection headingStyle={headingStyle} />
        <CertSection headingStyle={headingStyle} />
        <AchievementsSection headingStyle={headingStyle} />
      </article>
    );
  }

  if (template === "minimal") {
    const headingStyle = {
      fontSize: fs(9),
      textTransform: "uppercase",
      letterSpacing: "0.14em",
      color: "#64748b",
      marginBottom: "7px",
      fontWeight: 700,
    };

    return (
      <article className="paper-sheet mx-auto w-full max-w-[210mm] min-h-[297mm] p-8 shadow-lg sm:p-10">
        <div className="mb-5">
          <div className="font-bold tracking-tight text-slate-950" style={{ fontSize: fs(22) }}>
            {p.fullName || "Your Name"}
          </div>
          {p.headline && (
            <div
              className="mt-0.5 font-medium"
              style={{ color: accent, fontSize: fs(10.5) }}
            >
              {p.headline}
            </div>
          )}
          {contacts.length > 0 && (
            <div className="mt-2 text-slate-500" style={{ fontSize: fs(8.8) }}>
              {contacts.join("  |  ")}
            </div>
          )}
        </div>

        {resume?.summary && (
          <section className="mb-3">
            <h2 style={headingStyle}>{summaryHeading}</h2>
            <p className="leading-relaxed text-slate-700" style={{ fontSize: fs(9.5) }}>
              {resume.summary}
            </p>
          </section>
        )}
        <SkillsSection headingStyle={headingStyle} mode="pills" />
        <ExperienceSection headingStyle={headingStyle} />
        <ProjectsSection headingStyle={headingStyle} />
        <EducationSection headingStyle={headingStyle} />
        <CertSection headingStyle={headingStyle} />
        <AchievementsSection headingStyle={headingStyle} />
      </article>
    );
  }

  if (template === "bold") {
    const headingStyle = {
      fontSize: fs(10),
      textTransform: "uppercase",
      letterSpacing: "0.06em",
      color: accent,
      borderLeft: `3.5px solid ${accent}`,
      paddingLeft: "8px",
      marginBottom: "7px",
      fontWeight: 800,
    };

    return (
      <article className="paper-sheet mx-auto w-full max-w-[210mm] min-h-[297mm] overflow-hidden shadow-lg">
        <div className="px-8 py-7 text-white sm:px-10" style={{ backgroundColor: accent }}>
          <div className="font-extrabold leading-tight" style={{ fontSize: fs(23) }}>
            {p.fullName || "Your Name"}
          </div>
          {p.headline && (
            <div className="mt-1 font-medium opacity-95" style={{ fontSize: fs(11) }}>
              {p.headline}
            </div>
          )}
          {contacts.length > 0 && (
            <div className="mt-2.5 opacity-90" style={{ fontSize: fs(8.8) }}>
              {contacts.join("  •  ")}
            </div>
          )}
        </div>
        <div className="p-8 sm:px-10 sm:py-7">
          {resume?.summary && (
            <section className="mb-3">
              <h2 style={headingStyle}>{summaryHeading}</h2>
              <p className="leading-relaxed text-slate-800" style={{ fontSize: fs(9.5) }}>
                {resume.summary}
              </p>
            </section>
          )}
          <ExperienceSection headingStyle={headingStyle} />
          <ProjectsSection headingStyle={headingStyle} />
          <SkillsSection headingStyle={headingStyle} mode="pills" />
          <EducationSection headingStyle={headingStyle} />
          <CertSection headingStyle={headingStyle} />
          <AchievementsSection headingStyle={headingStyle} />
        </div>
      </article>
    );
  }

  // Modern Two-Column
  const headingStyle = {
    fontSize: fs(9.2),
    textTransform: "uppercase",
    letterSpacing: "0.09em",
    color: accent,
    borderBottom: "1.5px solid #e2e8f0",
    paddingBottom: "3px",
    marginBottom: "7px",
    fontWeight: 700,
  };

  return (
    <article className="paper-sheet mx-auto grid w-full max-w-[210mm] min-h-[297mm] grid-cols-1 shadow-lg sm:grid-cols-[34%_66%]">
      <div className="border-r border-slate-200 bg-slate-50 p-6">
        <div className="mb-4">
          <div className="font-bold leading-tight text-slate-950" style={{ fontSize: fs(18) }}>
            {p.fullName || "Your Name"}
          </div>
          {p.headline && (
            <div
              className="mt-1 font-semibold"
              style={{ color: accent, fontSize: fs(9.5) }}
            >
              {p.headline}
            </div>
          )}
        </div>

        {contacts.length > 0 && (
          <section className="mb-4">
            <h2 style={headingStyle}>Contact</h2>
            <ul
              className="space-y-1 text-slate-700 break-words"
              style={{ fontSize: fs(8.4) }}
            >
              {contacts.map((c, idx) => (
                <li key={idx}>{c}</li>
              ))}
            </ul>
          </section>
        )}

        <SkillsSection headingStyle={headingStyle} mode="pills" />
        <EducationSection headingStyle={headingStyle} compact />
        <CertSection headingStyle={headingStyle} />
      </div>

      <div className="p-6 sm:p-7">
        {resume?.summary && (
          <section className="mb-3">
            <h2 style={headingStyle}>{summaryHeading}</h2>
            <p className="leading-relaxed text-slate-800" style={{ fontSize: fs(9.5) }}>
              {resume.summary}
            </p>
          </section>
        )}
        <ExperienceSection headingStyle={headingStyle} />
        <ProjectsSection headingStyle={headingStyle} />
        <AchievementsSection headingStyle={headingStyle} />
      </div>
    </article>
  );
}

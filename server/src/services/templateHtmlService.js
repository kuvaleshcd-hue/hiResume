const esc = (str = "") =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const safeHex = (color, fallback = "#1d4ed8") =>
  /^#[0-9a-fA-F]{6}$/.test(String(color || "")) ? color : fallback;

const normalizeHttpUrl = (raw = "") => {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

const renderRichInlineHtml = (text = "", fallbackLink = "") => {
  const parts = String(text || "").split(
    /(•\s*GitHub|•\s*Live Demo|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s)]+)/gi
  );
  return parts
    .map((part) => {
      if (!part) return "";
      const trimmed = part.trim();
      if (/^•\s*GitHub$/i.test(trimmed)) {
        const href = fallbackLink
          ? normalizeHttpUrl(fallbackLink)
          : "https://github.com/kuvaleshcd-hue";
        return `• <a href="${esc(href)}" class="rich-link">GitHub</a>`;
      }
      if (/^•\s*Live Demo$/i.test(trimmed)) {
        return `• <a href="https://kuvalesh.netlify.app" class="rich-link">Live Demo</a>`;
      }
      const mdMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (mdMatch) {
        return `<a href="${esc(normalizeHttpUrl(mdMatch[2]))}" class="rich-link">${esc(
          mdMatch[1]
        )}</a>`;
      }
      if (/^https?:\/\//i.test(trimmed)) {
        const label = trimmed.replace(/^https?:\/\//, "").replace(/\/$/, "");
        return `<a href="${esc(trimmed)}" class="rich-link">${esc(label)}</a>`;
      }
      return esc(part);
    })
    .join("");
};

const cleanContactLinks = (p = {}) =>
  [p.email, p.phone, p.location, p.linkedin, p.github, p.website]
    .map((v) => String(v || "").trim())
    .filter(Boolean);

const renderBullets = (bullets = [], fallbackLink = "") => {
  const list = (bullets || []).map((b) => String(b || "").trim()).filter(Boolean);
  if (!list.length) return "";
  return `<ul class="bullets">${list
    .map(
      (b) =>
        `<li>${renderRichInlineHtml(b.replace(/^[•\-*]\s*/, ""), fallbackLink)}</li>`
    )
    .join("")}</ul>`;
};

const renderSkillsList = (skills = [], mode = "inline") => {
  const valid = (skills || []).filter((g) => (g.items || []).filter(Boolean).length);
  if (!valid.length) return "";
  if (mode === "bullets") {
    return `<ul class="bullets skills-bullets">${valid
      .map(
        (g) =>
          `<li><strong>${esc(g.category || "Skills")}:</strong> ${esc(
            (g.items || []).filter(Boolean).join(", ")
          )}</li>`
      )
      .join("")}</ul>`;
  }
  if (mode === "table") {
    return `<table class="skills-table"><tbody>${valid
      .map(
        (g) =>
          `<tr><td class="skill-cat-cell">${esc(g.category || "Skills")}</td><td class="skill-val-cell">${esc(
            (g.items || []).filter(Boolean).join(", ")
          )}</td></tr>`
      )
      .join("")}</tbody></table>`;
  }
  if (mode === "pills") {
    return valid
      .map(
        (g) => `
      <div class="skill-group">
        <div class="skill-cat">${esc(g.category || "Skills")}</div>
        <div class="pills">${(g.items || [])
          .filter(Boolean)
          .map((item) => `<span class="pill">${esc(item)}</span>`)
          .join("")}</div>
      </div>`
      )
      .join("");
  }
  return valid
    .map(
      (g) =>
        `<div class="skill-line"><strong>${esc(g.category || "Skills")}:</strong> ${esc(
          (g.items || []).filter(Boolean).join(", ")
        )}</div>`
    )
    .join("");
};

const renderExperience = (experience = [], isAts = false) =>
  (experience || [])
    .filter((e) => e.role || e.company)
    .map(
      (exp) => `
    <div class="entry">
      <div class="entry-head">
        <span class="entry-title">${esc(isAts ? (exp.company || exp.role) : (exp.role || exp.company))}</span>
        <span class="entry-meta">${esc(
          [exp.startDate, exp.current ? "Present" : exp.endDate]
            .filter(Boolean)
            .join(" – ")
        )}</span>
      </div>
      ${isAts && exp.role && exp.company ? `<div class="entry-sub">${esc(exp.role)}</div>` : (!isAts && exp.company ? `<div class="entry-sub">${esc(exp.company)}</div>` : "")}
      ${exp.subtitle ? `<div class="entry-sub">${esc(exp.subtitle)}</div>` : ""}
      ${renderBullets(exp.bullets)}
    </div>`
    )
    .join("");

const renderProjects = (projects = [], isAts = false) =>
  (projects || [])
    .filter((pr) => pr.name)
    .map((pr) => {
      const cleanName = pr.name.replace(/\s*\|\s*(GitHub|Live Demo)(\s*\|\s*(GitHub|Live Demo))?$/i, "");
      const hasGh = Boolean(pr.link || /GitHub/i.test(pr.name));
      const ghHref = pr.link ? normalizeHttpUrl(pr.link) : "https://github.com/kuvaleshcd-hue";
      const hasDemo = Boolean(pr.demoLink || /Live Demo/i.test(pr.name));
      const demoHref = pr.demoLink ? normalizeHttpUrl(pr.demoLink) : "https://kuvalesh.netlify.app";

      let linksHtml = "";
      if (hasGh) {
        linksHtml += ` | <a href="${esc(ghHref)}" class="proj-link">GitHub</a>`;
      }
      if (hasDemo) {
        linksHtml += ` | <a href="${esc(demoHref)}" class="proj-link">Live Demo</a>`;
      }

      return `
    <div class="entry">
      <div class="entry-head">
        <div class="entry-title"><span>${esc(cleanName)}</span>${linksHtml}</div>
        <div class="entry-meta">${esc(pr.date || "")}</div>
      </div>
      ${pr.subtitle ? `<div class="entry-sub">${esc(pr.subtitle)}</div>` : ""}
      ${pr.description ? `<p class="desc">${esc(pr.description)}</p>` : ""}
      ${renderBullets(pr.bullets, pr.link)}
    </div>`;
    })
    .join("");

const renderEducation = (education = [], isAts = false) =>
  (education || [])
    .filter((ed) => ed.school || ed.degree)
    .map(
      (ed) => `
    <div class="entry">
      <div class="entry-head">
        <span class="entry-title">${esc(isAts ? (ed.school || ed.degree) : ([ed.degree, ed.field].filter(Boolean).join(" in ") || ed.school))}</span>
        <span class="entry-meta">${esc(
          [ed.startDate, ed.endDate].filter(Boolean).join(" – ")
        )}</span>
      </div>
      <div class="entry-sub">${esc(
        isAts
          ? ([ed.degree, ed.field].filter(Boolean).join(" in ") || "Degree")
          : (ed.school || "")
      )}${ed.gpa ? ` · GPA ${esc(ed.gpa)}` : ""}</div>
      ${(ed.highlights || []).length ? renderBullets(ed.highlights) : ""}
    </div>`
    )
    .join("");

const renderCertifications = (certs = []) => {
  const valid = (certs || []).filter((c) => c.name);
  if (!valid.length) return "";
  return `<ul class="bullets">${valid
    .map(
      (c) =>
        `<li><strong>${esc(c.name)}</strong>${
          c.issuer ? ` — ${esc(c.issuer)}` : ""
        }${c.date ? ` (${esc(c.date)})` : ""}</li>`
    )
    .join("")}</ul>`;
};

const renderAchievements = (achievements = []) => {
  const valid = (achievements || []).map((a) => String(a || "").trim()).filter(Boolean);
  if (!valid.length) return "";
  return renderBullets(valid);
};

const renderLanguages = (languages = []) => {
  const valid = (languages || []).map((l) => String(l || "").trim()).filter(Boolean);
  if (!valid.length) return "";
  return `<ul class="bullets"><li>${esc(valid.join(", "))}</li></ul>`;
};

const VALID_SECTION_IDS = [
  "summary",
  "education",
  "skills",
  "experience",
  "projects",
  "achievements",
  "certifications",
  "languages",
];

const TEMPLATE_DEFAULT_ORDERS = {
  ats: [
    "summary",
    "education",
    "skills",
    "experience",
    "projects",
    "achievements",
    "languages",
    "certifications",
  ],
  minimal: [
    "summary",
    "skills",
    "experience",
    "projects",
    "education",
    "certifications",
    "achievements",
    "languages",
  ],
  classic: [
    "summary",
    "experience",
    "projects",
    "skills",
    "education",
    "certifications",
    "achievements",
    "languages",
  ],
  bold: [
    "summary",
    "experience",
    "projects",
    "skills",
    "education",
    "certifications",
    "achievements",
    "languages",
  ],
  modern: [
    "summary",
    "experience",
    "projects",
    "skills",
    "education",
    "certifications",
    "achievements",
    "languages",
  ],
};

function resolveSectionOrder(rawOrder, template = "ats") {
  const defaults = TEMPLATE_DEFAULT_ORDERS[template] || TEMPLATE_DEFAULT_ORDERS.ats;
  const validSet = new Set(VALID_SECTION_IDS);
  const input = Array.isArray(rawOrder) ? rawOrder.filter((id) => validSet.has(id)) : [];
  const source = input.length > 0 ? input : defaults;
  const deduped = Array.from(new Set(source));
  for (const id of defaults) {
    if (!deduped.includes(id)) deduped.push(id);
  }
  return deduped;
}

function buildResumeHtml(resume = {}) {
  const template = ["ats", "classic", "modern", "minimal", "bold"].includes(
    resume.template
  )
    ? resume.template
    : "ats";
  const accent = safeHex(resume.accentColor, "#1d4ed8");
  const rawFontSize = Number(resume.fontSize);
  const fontSizePct = Number.isFinite(rawFontSize)
    ? Math.min(125, Math.max(80, rawFontSize))
    : 100;
  const fontScale = fontSizePct / 100;
  const pt = (val) => `${(val * fontScale).toFixed(2)}pt`;
  const p = resume.personalInfo || {};
  const contacts = cleanContactLinks(p);

  const summaryTitle = resume.summaryHeading || "PROFESSIONAL SUMMARY";
  const projHeading = resume.projectsTitle || "PROJECTS";
  const achHeading = resume.achievementsTitle || "HONORS & ACHIEVEMENTS";

  const summaryBlock = resume.summary
    ? `<section class="section"><h2>${esc(summaryTitle)}</h2><p class="summary">${esc(
        resume.summary
      )}</p></section>`
    : "";
  const expHtml = renderExperience(resume.experience, template === "ats");
  const expBlock = expHtml
    ? `<section class="section"><h2>WORK EXPERIENCE</h2>${expHtml}</section>`
    : "";
  const projHtml = renderProjects(resume.projects, template === "ats");
  const projBlock = projHtml
    ? `<section class="section"><h2>${esc(projHeading)}</h2>${projHtml}</section>`
    : "";
  const eduHtml = renderEducation(resume.education, template === "ats");
  const eduBlock = eduHtml
    ? `<section class="section"><h2>EDUCATION</h2>${eduHtml}</section>`
    : "";
  const certHtml = renderCertifications(resume.certifications);
  const certBlock = certHtml
    ? `<section class="section"><h2>Certifications</h2>${certHtml}</section>`
    : "";
  const achHtml = renderAchievements(resume.achievements);
  const achBlock = achHtml
    ? `<section class="section"><h2>${esc(achHeading)}</h2>${achHtml}</section>`
    : "";
  const langHtml = renderLanguages(resume.languages);
  const langBlock = langHtml
    ? `<section class="section"><h2>LANGUAGES</h2>${langHtml}</section>`
    : "";

  const sectionOrder = resolveSectionOrder(resume.sectionOrder, template);
  const renderOrderedSections = (blocks, filterIds = null) =>
    sectionOrder
      .filter((id) => (!filterIds || filterIds.has(id)) && Boolean(blocks[id]))
      .map((id) => blocks[id])
      .join("\n");

  let bodyHtml = "";
  let templateCss = "";

  if (template === "ats") {
    const row1Tokens = [];
    if (p.location) row1Tokens.push(`<span>${esc(p.location)}</span>`);
    if (p.phone) row1Tokens.push(`<span>${esc(p.phone)}</span>`);
    if (p.email) {
      row1Tokens.push(`<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`);
    }

    const row2Tokens = [];
    if (p.website) {
      row2Tokens.push(
        `<a href="${esc(normalizeHttpUrl(p.website))}">${esc(
          p.website.replace(/^https?:\/\//, "").replace(/\/$/, "")
        )}</a>`
      );
    }
    if (p.github) {
      const ghHref = p.github.includes("github.com/")
        ? normalizeHttpUrl(p.github)
        : `https://github.com/${p.github.replace(/^GitHub:\s*/i, "")}`;
      const ghLabel = p.github.includes("github.com/")
        ? `GitHub: ${p.github.split("github.com/")[1]}`
        : p.github.startsWith("GitHub:")
        ? p.github
        : `GitHub: ${p.github}`;
      row2Tokens.push(`<a href="${esc(ghHref)}">${esc(ghLabel)}</a>`);
    }
    if (p.linkedin) {
      row2Tokens.push(
        `<a href="${esc(normalizeHttpUrl(p.linkedin))}">${esc(p.linkedin)}</a>`
      );
    }

    const skillsHtml = renderSkillsList(resume.skills, "bullets");
    const skillsBlock = skillsHtml
      ? `<section class="section"><h2>TECHNICAL SKILLS</h2>${skillsHtml}</section>`
      : "";

    const orderedBody = renderOrderedSections({
      summary: summaryBlock,
      education: eduBlock,
      skills: skillsBlock,
      experience: expBlock,
      projects: projBlock,
      achievements: achBlock,
      certifications: certBlock,
      languages: langBlock,
    });

    bodyHtml = `
      <header class="ats-header">
        <h1>${esc((p.fullName || "YOUR NAME").toUpperCase())}</h1>
        ${row1Tokens.length ? `<div class="ats-subline">${row1Tokens.join(" &nbsp;|&nbsp; ")}</div>` : ""}
        ${row2Tokens.length ? `<div class="ats-subline">${row2Tokens.join(" &nbsp;|&nbsp; ")}</div>` : ""}
      </header>
      ${orderedBody}
    `;
    templateCss = `
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; padding: 8mm 14mm; color: #0f172a; font-size: ${pt(8.8)}; line-height: 1.34; }
      .ats-header { text-align: center; margin-bottom: 6px; }
      .ats-header h1 { font-size: ${pt(17)}; font-weight: 800; letter-spacing: 0.6px; margin: 0 0 2px 0; color: #0f172a; }
      .ats-subline { font-size: ${pt(8.8)}; color: #0f172a; margin-top: 1.5px; }
      .ats-subline a, .rich-link, .proj-link { color: ${accent}; text-decoration: underline; text-underline-offset: 2px; }
      h2 { font-size: ${pt(9.6)}; font-weight: 800; text-transform: uppercase; letter-spacing: 0.4px; color: ${accent}; border-bottom: 1.2px solid #1e3a8a; padding-bottom: 1.5px; margin: 8px 0 3px; }
      .summary { text-align: justify; color: #1e293b; margin: 0; font-size: ${pt(8.8)}; line-height: 1.35; }
      .entry { margin-bottom: 5px; }
      .entry-head { display: flex; justify-content: space-between; align-items: baseline; font-size: ${pt(9.2)}; }
      .entry-title { font-weight: 700; color: #0f172a; }
      .entry-meta { font-size: ${pt(8.5)}; font-weight: 500; color: #334155; white-space: nowrap; }
      .entry-sub { font-size: ${pt(8.6)}; font-style: italic; color: #334155; margin: 0 0 1.5px; }
      .bullets { margin: 1.5px 0 0; padding-left: 17px; font-size: ${pt(8.7)}; line-height: 1.33; color: #1e293b; }
      .bullets li { margin-bottom: 1px; }
    `;
  } else if (template === "classic") {
    const skillsHtml = renderSkillsList(resume.skills, "inline");
    const skillsBlock = skillsHtml
      ? `<section class="section"><h2>Skills</h2>${skillsHtml}</section>`
      : "";
    const orderedBody = renderOrderedSections({
      summary: summaryBlock,
      experience: expBlock,
      projects: projBlock,
      skills: skillsBlock,
      education: eduBlock,
      certifications: certBlock,
      achievements: achBlock,
      languages: langBlock,
    });
    bodyHtml = `
      <header class="classic-header">
        <h1>${esc(p.fullName || "Your Name")}</h1>
        ${p.headline ? `<div class="headline">${esc(p.headline)}</div>` : ""}
        <div class="contacts">${contacts.map((c) => `<span>${esc(c)}</span>`).join(" · ")}</div>
      </header>
      ${orderedBody}
    `;
    templateCss = `
      body { font-family: Georgia, "Times New Roman", serif; padding: 14mm 16mm; color: #111827; }
      .classic-header { text-align: center; border-bottom: 1.5px solid #111827; padding-bottom: 10px; margin-bottom: 14px; }
      .classic-header h1 { font-size: ${pt(22)}; margin: 0; letter-spacing: 0.4px; }
      .headline { font-size: ${pt(11)}; color: #374151; margin-top: 3px; font-style: italic; }
      .contacts { font-size: ${pt(9)}; color: #4b5563; margin-top: 6px; }
      h2 { font-size: ${pt(11)}; text-transform: uppercase; letter-spacing: 1px; border-bottom: 1px solid #d1d5db; padding-bottom: 3px; margin: 12px 0 7px; color: ${accent}; }
    `;
  } else if (template === "minimal") {
    const skillsHtml = renderSkillsList(resume.skills, "pills");
    const skillsBlock = skillsHtml
      ? `<section class="section"><h2>Skills</h2>${skillsHtml}</section>`
      : "";
    const orderedBody = renderOrderedSections({
      summary: summaryBlock,
      skills: skillsBlock,
      experience: expBlock,
      projects: projBlock,
      education: eduBlock,
      certifications: certBlock,
      achievements: achBlock,
      languages: langBlock,
    });
    bodyHtml = `
      <header class="min-header">
        <h1>${esc(p.fullName || "Your Name")}</h1>
        ${p.headline ? `<div class="headline">${esc(p.headline)}</div>` : ""}
        <div class="contacts">${contacts.map((c) => `<span>${esc(c)}</span>`).join(" &nbsp;|&nbsp; ")}</div>
      </header>
      ${orderedBody}
    `;
    templateCss = `
      body { font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif; padding: 15mm 16mm; color: #0f172a; }
      .min-header { margin-bottom: 16px; }
      .min-header h1 { font-size: ${pt(23)}; font-weight: 700; margin: 0; letter-spacing: -0.5px; }
      .headline { font-size: ${pt(11)}; color: ${accent}; font-weight: 500; margin-top: 2px; }
      .contacts { font-size: ${pt(9)}; color: #64748b; margin-top: 7px; }
      h2 { font-size: ${pt(9.5)}; text-transform: uppercase; letter-spacing: 1.4px; color: #64748b; margin: 14px 0 7px; }
      .pill { display: inline-block; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 4px; padding: 2px 7px; font-size: ${pt(8.5)}; margin: 2px 4px 2px 0; }
      .skill-cat { font-size: ${pt(8.5)}; font-weight: 600; color: #334155; margin-top: 5px; }
    `;
  } else if (template === "bold") {
    const skillsHtml = renderSkillsList(resume.skills, "pills");
    const skillsBlock = skillsHtml
      ? `<section class="section"><h2>Core Competencies</h2>${skillsHtml}</section>`
      : "";
    const orderedBody = renderOrderedSections({
      summary: summaryBlock,
      experience: expBlock,
      projects: projBlock,
      skills: skillsBlock,
      education: eduBlock,
      certifications: certBlock,
      achievements: achBlock,
      languages: langBlock,
    });
    bodyHtml = `
      <header class="bold-banner">
        <h1>${esc(p.fullName || "Your Name")}</h1>
        ${p.headline ? `<div class="headline">${esc(p.headline)}</div>` : ""}
        <div class="contacts">${contacts.map((c) => `<span>${esc(c)}</span>`).join(" &nbsp;•&nbsp; ")}</div>
      </header>
      <div class="bold-body">
        ${orderedBody}
      </div>
    `;
    templateCss = `
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; padding: 0; color: #111827; }
      .bold-banner { background: ${accent}; color: #ffffff; padding: 14mm 16mm 11mm; }
      .bold-banner h1 { font-size: ${pt(24)}; margin: 0; font-weight: 800; }
      .bold-banner .headline { font-size: ${pt(11.5)}; opacity: 0.94; margin-top: 3px; font-weight: 500; }
      .bold-banner .contacts { font-size: ${pt(8.8)}; opacity: 0.9; margin-top: 8px; }
      .bold-body { padding: 10mm 16mm 14mm; }
      h2 { font-size: ${pt(10.5)}; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: ${accent}; border-left: 3.5px solid ${accent}; padding-left: 8px; margin: 13px 0 7px; }
      .pill { display: inline-block; border: 1px solid ${accent}; color: #111827; border-radius: 999px; padding: 2px 8px; font-size: ${pt(8.3)}; margin: 2px 4px 2px 0; }
      .skill-cat { font-size: ${pt(8.6)}; font-weight: 700; color: #374151; margin-top: 5px; }
    `;
  } else {
    const skillsHtml = renderSkillsList(resume.skills, "pills");
    const sidebarOrder = new Set(["skills", "education", "certifications", "languages"]);
    const mainOrder = new Set(["summary", "experience", "projects", "achievements"]);
    const modernBlocks = {
      skills: skillsHtml ? `<section class="side-sec"><h2>Skills</h2>${skillsHtml}</section>` : "",
      education: eduHtml ? `<section class="side-sec"><h2>Education</h2>${eduHtml}</section>` : "",
      certifications: certHtml
        ? `<section class="side-sec"><h2>Certifications</h2>${certHtml}</section>`
        : "",
      languages: langHtml ? `<section class="side-sec"><h2>Languages</h2>${langHtml}</section>` : "",
      summary: summaryBlock,
      experience: expBlock,
      projects: projBlock,
      achievements: achBlock,
    };
    bodyHtml = `
      <div class="modern-grid">
        <aside class="modern-side">
          <div class="modern-id">
            <h1>${esc(p.fullName || "Your Name")}</h1>
            ${p.headline ? `<div class="headline">${esc(p.headline)}</div>` : ""}
          </div>
          <section class="side-sec">
            <h2>Contact</h2>
            <ul class="contact-list">${contacts.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
          </section>
          ${renderOrderedSections(modernBlocks, sidebarOrder)}
        </aside>
        <main class="modern-main">
          ${renderOrderedSections(modernBlocks, mainOrder)}
        </main>
      </div>
    `;
    templateCss = `
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; padding: 0; color: #0f172a; }
      .modern-grid { display: grid; grid-template-columns: 33% 67%; min-height: 297mm; }
      .modern-side { background: #f8fafc; border-right: 1px solid #e2e8f0; padding: 14mm 8mm 14mm 12mm; }
      .modern-main { padding: 14mm 14mm 14mm 11mm; }
      .modern-id h1 { font-size: ${pt(19)}; margin: 0; line-height: 1.15; color: #0f172a; }
      .modern-id .headline { font-size: ${pt(10)}; color: ${accent}; font-weight: 600; margin-top: 4px; }
      .modern-side h2, .modern-main h2 { font-size: ${pt(9.5)}; text-transform: uppercase; letter-spacing: 1px; color: ${accent}; border-bottom: 1.5px solid #e2e8f0; padding-bottom: 3px; margin: 13px 0 7px; }
      .contact-list { list-style: none; padding: 0; margin: 0; font-size: ${pt(8.5)}; color: #334155; word-break: break-word; }
      .contact-list li { margin-bottom: 4px; }
      .pill { display: inline-block; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 6px; font-size: ${pt(8)}; margin: 2px 3px 2px 0; }
      .skill-cat { font-size: ${pt(8.2)}; font-weight: 700; color: #334155; margin-top: 6px; }
      .modern-side .entry-head { display: block; }
      .modern-side .entry-meta { text-align: left; margin-top: 1px; }
    `;
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(resume.title || p.fullName || "Resume")}</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-size: ${pt(9.5)}; line-height: 1.42; background: #ffffff; }
  .section { margin-bottom: 8px; }
  .summary { margin: 0; color: #1f2937; }
  .entry { margin-bottom: 8px; break-inside: avoid; }
  .entry-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; }
  .entry-title { font-weight: 700; color: #0f172a; }
  .entry-org { color: #334155; font-weight: 500; }
  .entry-meta { font-size: ${pt(8.4)}; color: #64748b; white-space: nowrap; text-align: right; }
  .entry-sub { font-size: ${pt(8.5)}; font-style: italic; color: #475569; margin-top: 1px; }
  .desc { margin: 2px 0; color: #334155; }
  .link-note { font-size: ${pt(8.2)}; color: ${accent}; margin-top: 2px; }
  .rich-link, .proj-link { color: ${accent}; text-decoration: underline; }
  .bullets { margin: 3px 0 0 16px; padding: 0; }
  .bullets li { margin-bottom: 2px; color: #1f2937; }
  .skill-line { margin-bottom: 3px; font-size: ${pt(9.2)}; }
  ${templateCss}
</style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
}

function buildCoverLetterHtml(letter = {}) {
  const s = letter.senderInfo || {};
  const today = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const paragraphs = String(letter.content || "")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${esc(letter.title || "Cover Letter")}</title>
<style>
  @page { size: A4; margin: 18mm 20mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111827; font-size: 10.5pt; line-height: 1.62; margin: 0; }
  header { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 20px; }
  h1 { font-size: 20pt; margin: 0; color: #0f172a; }
  .meta { font-size: 9.2pt; color: #475569; margin-top: 5px; }
  .date { color: #64748b; font-size: 9.5pt; margin-bottom: 14px; }
  .recipient { margin-bottom: 18px; font-size: 10pt; color: #1e293b; }
  p { margin: 0 0 12px; white-space: pre-line; }
</style>
</head>
<body>
  <header>
    <h1>${esc(s.fullName || "Applicant")}</h1>
    <div class="meta">${esc(
      [s.email, s.phone, s.location, s.linkedin].filter(Boolean).join(" · ")
    )}</div>
  </header>
  <div class="date">${esc(today)}</div>
  ${
    letter.companyName || letter.jobTitle
      ? `<div class="recipient">
          <strong>${esc(letter.hiringManager || "Hiring Manager")}</strong><br/>
          ${letter.companyName ? `${esc(letter.companyName)}<br/>` : ""}
          ${letter.jobTitle ? `Re: ${esc(letter.jobTitle)}` : ""}
        </div>`
      : ""
  }
  <main>
    ${paragraphs.map((p) => `<p>${esc(p)}</p>`).join("")}
  </main>
</body>
</html>`;
}

module.exports = {
  buildResumeHtml,
  buildCoverLetterHtml,
};

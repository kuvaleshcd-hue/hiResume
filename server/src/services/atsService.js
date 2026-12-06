const { generateChat, generateJson } = require("./aiService");
const { fetchGitHubContext, fetchGitHubRepoContext } = require("./githubService");
const { clampScore, sanitizeStringArray } = require("../utils/jsonHelper");

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "has", "had",
  "are", "was", "were", "will", "would", "can", "could", "should", "may",
  "you", "your", "our", "we", "they", "their", "them", "who", "what", "when",
  "where", "which", "while", "into", "about", "over", "under", "across",
  "through", "between", "within", "such", "other", "more", "most", "some",
  "any", "all", "each", "both", "than", "then", "also", "well", "work",
  "working", "role", "team", "years", "year", "experience", "ability",
  "strong", "skills", "skill", "using", "used", "build", "building", "help",
  "including", "required", "preferred", "plus", "must", "nice", "good",
  "great", "excellent", "looking", "seeking", "join", "company", "position",
  "candidate", "responsibilities", "requirements", "qualifications", "equal",
  "opportunity", "employer", "benefits", "salary", "remote", "hybrid", "full",
  "time", "part", "etc", "based", "related", "degree", "bachelor", "master",
]);

const MULTIWORD_SKILLS = [
  "react", "next.js", "node.js", "express.js", "typescript", "javascript",
  "tailwind css", "mongodb", "postgresql", "mysql", "redis", "graphql",
  "rest api", "restful apis", "docker", "kubernetes", "aws", "gcp", "azure",
  "ci/cd", "git", "github actions", "python", "django", "fastapi", "flask", "java",
  "spring boot", "c++", "go", "rust", "machine learning", "deep learning",
  "natural language processing", "nlp", "stt", "tts", "ffmpeg", "llm", "ollama",
  "langchain", "rag", "system design", "microservices", "unit testing", "jest",
  "playwright", "cypress", "puppeteer", "html5", "css3", "figma", "agile", "scrum",
  "data structures", "algorithms", "sql", "nosql", "oauth", "jwt",
  "websockets", "linux", "terraform", "prometheus", "grafana", "scikit-learn",
];

function serializeResumeText(resume = {}) {
  const personal = resume.personalInfo || {};
  const parts = [];

  if (personal.fullName) parts.push(`Name: ${personal.fullName}`);
  if (personal.headline || resume.targetRole) {
    parts.push(`Target Role: ${resume.targetRole || personal.headline}`);
  }
  if (resume.summary) {
    parts.push(`${resume.summaryHeading || "Summary"}:\n${resume.summary}`);
  }

  if (Array.isArray(resume.skills) && resume.skills.length) {
    const skillsText = resume.skills
      .map((g) => `${g.category || "Skills"}: ${(g.items || []).join(", ")}`)
      .filter((line) => line.length > 8)
      .join("\n");
    if (skillsText) parts.push(`Skills:\n${skillsText}`);
  }

  if (Array.isArray(resume.experience) && resume.experience.length) {
    const expText = resume.experience
      .map((exp) => {
        const header = `${exp.role || ""} at ${exp.company || ""} (${exp.startDate || ""} - ${
          exp.current ? "Present" : exp.endDate || ""
        })`;
        const sub = exp.subtitle ? `${exp.subtitle}\n` : "";
        const bullets = (exp.bullets || []).map((b) => `- ${b}`).join("\n");
        return `${header}\n${sub}${bullets}`;
      })
      .join("\n\n");
    parts.push(`Experience:\n${expText}`);
  }

  if (Array.isArray(resume.projects) && resume.projects.length) {
    const projText = resume.projects
      .map((proj) => {
        const stack = (proj.techStack || []).join(", ");
        const sub = proj.subtitle ? `${proj.subtitle} ` : "";
        const bullets = (proj.bullets || []).map((b) => `- ${b}`).join("\n");
        return `${proj.name || ""} ${proj.date ? `(${proj.date})` : ""} ${
          stack ? `[${stack}]` : ""
        }: ${sub}${proj.description || ""}\n${bullets}`;
      })
      .join("\n\n");
    parts.push(`${resume.projectsTitle || "Projects"}:\n${projText}`);
  }

  if (Array.isArray(resume.education) && resume.education.length) {
    const eduText = resume.education
      .map(
        (ed) =>
          `${ed.degree || ""} ${ed.field || ""} — ${ed.school || ""} (${ed.startDate || ""}-${
            ed.endDate || ""
          })`
      )
      .join("\n");
    parts.push(`Education:\n${eduText}`);
  }

  if (Array.isArray(resume.certifications) && resume.certifications.length) {
    const certText = resume.certifications
      .map((c) => `${c.name || ""} (${c.issuer || ""})`)
      .join(", ");
    parts.push(`Certifications: ${certText}`);
  }

  if (Array.isArray(resume.achievements) && resume.achievements.filter(Boolean).length) {
    parts.push(
      `${resume.achievementsTitle || "Achievements"}:\n${resume.achievements
        .filter(Boolean)
        .map((a) => `- ${a}`)
        .join("\n")}`
    );
  }

  return parts.join("\n\n");
}

function extractKeywordsFromJD(jobDescription = "") {
  const lower = jobDescription.toLowerCase();
  const found = new Set();

  for (const term of MULTIWORD_SKILLS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (regex.test(lower)) {
      found.add(term);
    }
  }

  const tokens = jobDescription.match(/[A-Za-z][A-Za-z0-9.+#/-]{1,28}/g) || [];
  const freq = new Map();
  for (const raw of tokens) {
    const cleaned = raw.replace(/^[./-]+|[./-]+$/g, "");
    const key = cleaned.toLowerCase();
    if (key.length < 2 || STOPWORDS.has(key)) continue;
    const isTechnicalShape =
      /[A-Z]{2,}|[+#/.]/.test(cleaned) || /^[A-Z][a-z]+[A-Z]/.test(cleaned);
    freq.set(key, {
      display: cleaned,
      count: (freq.get(key)?.count || 0) + (isTechnicalShape ? 2 : 1),
    });
  }

  const ranked = [...freq.entries()]
    .filter(([, meta]) => meta.count >= 2)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 28);

  for (const [, meta] of ranked) {
    if (!found.has(meta.display.toLowerCase())) {
      found.add(meta.display);
    }
  }

  return Array.from(found).slice(0, 30);
}

function matchResumeKeywords(resume, jobDescription) {
  const resumeText = serializeResumeText(resume).toLowerCase();
  const keywords = extractKeywordsFromJD(jobDescription);
  const matched = [];
  const missing = [];

  for (const kw of keywords) {
    const needle = kw.toLowerCase();
    if (resumeText.includes(needle)) {
      matched.push(kw);
    } else {
      missing.push(kw);
    }
  }

  const ratio = keywords.length ? Math.round((matched.length / keywords.length) * 100) : 0;
  return { matched, missing, deterministicScore: ratio };
}

function computeBaselineMetrics(resume = {}) {
  const p = resume.personalInfo || {};
  const contactChecks = [
    p.fullName,
    p.email,
    p.phone,
    p.location,
    p.linkedin || p.github || p.website,
  ];
  const contactCount = contactChecks.filter((v) => String(v || "").trim()).length;

  const summaryWords = String(resume.summary || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  const skillCount = (resume.skills || []).reduce(
    (sum, group) => sum + (group.items || []).filter(Boolean).length,
    0
  );
  const expEntries = (resume.experience || []).filter((e) => e.company || e.role);
  const allBullets = [
    ...expEntries.flatMap((e) => e.bullets || []),
    ...(resume.projects || []).flatMap((pr) => pr.bullets || []),
  ].filter(Boolean);

  const quantifiedBullets = allBullets.filter((b) =>
    /\d+%|\$\d+|\d+x|\d+\+|\b\d+\b/i.test(b)
  ).length;
  const eduCount = (resume.education || []).filter((e) => e.school || e.degree).length;
  const projCount = (resume.projects || []).filter((pr) => pr.name).length;

  let completeness = 15;
  completeness += Math.min(20, contactCount * 4);
  completeness += summaryWords >= 25 ? 15 : summaryWords > 0 ? 8 : 0;
  completeness += Math.min(15, skillCount * 1.5);
  completeness += Math.min(20, expEntries.length * 10 + projCount * 5);
  completeness += eduCount > 0 ? 15 : 0;
  completeness = clampScore(completeness, 45);

  let structure = 40;
  if (summaryWords >= 25 && summaryWords <= 95) structure += 15;
  if (skillCount >= 6) structure += 15;
  if (allBullets.length >= 3) structure += 15;
  if (eduCount > 0) structure += 15;
  structure = clampScore(structure, 55);

  let readability = 45;
  if (summaryWords > 0 && summaryWords <= 95) readability += 15;
  if (allBullets.length > 0) {
    const avgLen =
      allBullets.reduce((s, b) => s + b.split(/\s+/).length, 0) / allBullets.length;
    if (avgLen >= 8 && avgLen <= 26) readability += 20;
    else readability += 10;
    const quantRatio = quantifiedBullets / allBullets.length;
    readability += Math.round(quantRatio * 20);
  }
  readability = clampScore(readability, 50);

  return {
    completeness,
    structure,
    readability,
    stats: {
      contactCount,
      summaryWords,
      skillCount,
      experienceCount: expEntries.length,
      projectCount: projCount,
      bulletCount: allBullets.length,
      quantifiedBullets,
      educationCount: eduCount,
      achievementsCount: (resume.achievements || []).filter(Boolean).length,
    },
  };
}

async function generateSummary({ resume, targetRole, tone = "impactful", model }) {
  const role =
    targetRole ||
    resume?.targetRole ||
    resume?.personalInfo?.headline ||
    "Software Engineer";
  const resumeText = serializeResumeText(resume);
  const system =
    "You are an expert ATS resume strategist. Write concise, high-impact, metric-oriented resume summaries/objectives without cliches or first-person pronouns (no 'I', 'my', 'me'). Return strict JSON.";
  const prompt = `Target Role: ${role}
Preferred Tone: ${tone}

Candidate Resume Context:
${resumeText || "Early-career candidate building a modern technical resume."}

Generate JSON with this exact schema:
{
  "summary": "A crisp 3-4 sentence ATS-friendly summary/objective (45-75 words) tailored to ${role}.",
  "alternatives": [
    "Alternative concise variation focused on execution and technical depth.",
    "Alternative variation focused on outcomes and collaboration."
  ]
}`;

  const result = await generateJson({ system, prompt, model, temperature: 0.4 });
  return {
    model: result.model,
    summary: String(result.data?.summary || "").trim(),
    alternatives: sanitizeStringArray(result.data?.alternatives, 3),
  };
}

async function enhanceExperienceBullets({
  role,
  company,
  rawNotes,
  bullets = [],
  targetRole,
  model,
}) {
  const contextLines = [
    ...(Array.isArray(bullets) ? bullets : []),
    ...(rawNotes ? [rawNotes] : []),
  ]
    .map((s) => String(s || "").trim())
    .filter(Boolean);

  const system =
    "You are an expert technical recruiter and ATS resume writer. Transform rough notes or weak bullets into strong STAR/XYZ achievement bullets ('Accomplished [X] measured by [Y] doing [Z]') starting with varied action verbs and specific technologies. Return strict JSON.";
  const prompt = `Position: ${role || "Engineer"} at ${company || "Company"}
Target Resume Role: ${targetRole || role || "Software Engineer"}
Input Notes / Bullets:
${
  contextLines.length
    ? contextLines.map((b) => `- ${b}`).join("\n")
    : "- Built core features and collaborated across engineering teams."
}

Return JSON with this exact schema:
{
  "bullets": [
    "Strong ATS bullet 1 (14-24 words)",
    "Strong ATS bullet 2 (14-24 words)",
    "Strong ATS bullet 3 (14-24 words)"
  ],
  "tips": ["Short tip on quantifying or tailoring these bullets"]
}`;

  const result = await generateJson({ system, prompt, model, temperature: 0.35 });
  return {
    model: result.model,
    bullets: sanitizeStringArray(result.data?.bullets, 8),
    tips: sanitizeStringArray(result.data?.tips, 4),
  };
}

async function suggestSkills({ targetRole, resume, model }) {
  const role = targetRole || resume?.targetRole || "Software Engineer";
  const existing = (resume?.skills || [])
    .flatMap((g) => g.items || [])
    .filter(Boolean);
  const resumeText = serializeResumeText(resume);

  const system =
    "You are an ATS keyword specialist. Suggest clean, categorized, industry-standard skills for the target role without inventing fake proficiency labels. Return strict JSON.";
  const prompt = `Target Role: ${role}
Already Listed Skills: ${existing.join(", ") || "None"}
Resume Context:
${resumeText}

Return JSON with this exact schema:
{
  "groups": [
    { "category": "Languages & Core", "items": ["Skill1", "Skill2"] },
    { "category": "Frameworks & Tools", "items": ["Skill3", "Skill4"] },
    { "category": "Cloud, Data & Practices", "items": ["Skill5", "Skill6"] }
  ],
  "missingCoreSkills": ["High-value ATS skills relevant to ${role} not yet listed"]
}`;

  const result = await generateJson({ system, prompt, model, temperature: 0.3 });
  const groups = Array.isArray(result.data?.groups)
    ? result.data.groups
        .map((g) => ({
          category: String(g?.category || "Core Skills").trim(),
          items: sanitizeStringArray(g?.items, 15),
        }))
        .filter((g) => g.items.length > 0)
    : [];

  return {
    model: result.model,
    groups,
    missingCoreSkills: sanitizeStringArray(result.data?.missingCoreSkills, 15),
  };
}

async function generateFullDraft({
  fullName,
  targetRole,
  experienceLevel = "mid-level",
  backgroundNotes,
  skillsHint,
  githubUrl,
  model,
}) {
  const githubContext = githubUrl ? await fetchGitHubContext(githubUrl) : null;

  let githubSection = "";
  if (githubContext) {
    githubSection = `\nGitHub Profile Telemetry (${githubContext.username}):
- Name: ${githubContext.name}
- Bio: ${githubContext.bio}
- Location: ${githubContext.location}
- Website: ${githubContext.blog}
- Repositories:
${githubContext.repos
  .map(
    (r) =>
      `  * ${r.name} (${r.language || "Code"}, ${r.stars} stars): ${r.description} [${r.url}]`
  )
  .join("\n")}`;
  }

  const system =
    "You are a senior resume architect. Create a concise, realistic, ATS-ready resume JSON from the candidate's background notes and GitHub repositories if provided. Keep to top 2-3 projects, 1-2 experience entries, and crisp 1-line STAR bullets. Return strict JSON.";
  const prompt = `Candidate Name: ${fullName || githubContext?.name || "Candidate"}
Target Role: ${targetRole || "Full-Stack Developer"}
Experience Level: ${experienceLevel}
Skills Hint: ${skillsHint || "Not specified"}
Background Notes:
${
  backgroundNotes ||
  "Software engineer with full-stack MERN projects, REST APIs, and local AI tooling."
}${githubSection}

Return JSON matching this exact structure:
{
  "headline": "Target professional headline",
  "location": "City, State/Country if known",
  "website": "Website URL if known",
  "github": "${githubContext?.username || ""}",
  "summary": "2-3 sentence high-impact ATS objective/summary",
  "skills": [
    { "category": "Languages", "items": ["..."] },
    { "category": "Backend / APIs", "items": ["..."] },
    { "category": "Frontend", "items": ["..."] },
    { "category": "Tools & Infra", "items": ["..."] }
  ],
  "experience": [
    {
      "company": "Company Name",
      "role": "Role Title",
      "subtitle": "Short context or award if relevant",
      "location": "City / Remote",
      "startDate": "2025",
      "endDate": "Present",
      "current": true,
      "bullets": ["Bullet 1", "Bullet 2"]
    }
  ],
  "projectsTitle": "RELEVANT PROJECTS",
  "projects": [
    {
      "name": "Project Name | Short Tagline",
      "date": "2025 – 2026",
      "subtitle": "Hackathon / Recognition if any",
      "link": "https://github.com/...",
      "techStack": ["React", "Node.js"],
      "description": "One-sentence overview",
      "bullets": ["Achievement bullet 1", "Achievement bullet 2"]
    }
  ],
  "education": [
    {
      "school": "University / College Name",
      "degree": "B.E. / B.S.",
      "field": "Computer / Information Science",
      "startDate": "2023",
      "endDate": "2027",
      "gpa": ""
    }
  ],
  "achievements": [
    "Notable hackathon shortlist, publication, or award if applicable"
  ]
}`;

  const result = await generateJson({
    system,
    prompt,
    model,
    temperature: 0.35,
    maxTokens: 1400,
  });
  const d = result.data || {};

  return {
    model: result.model,
    githubImported: Boolean(githubContext),
    draft: {
      headline: String(d.headline || targetRole || "").trim(),
      location: String(d.location || githubContext?.location || "").trim(),
      website: String(d.website || githubContext?.blog || "").trim(),
      github: String(d.github || githubContext?.username || "").trim(),
      summary: String(d.summary || "").trim(),
      skills: Array.isArray(d.skills)
        ? d.skills
            .map((g) => ({
              category: String(g?.category || "Skills").trim(),
              items: sanitizeStringArray(g?.items, 15),
            }))
            .filter((g) => g.items.length)
        : [],
      experience: Array.isArray(d.experience)
        ? d.experience.map((e) => ({
            company: String(e?.company || "").trim(),
            role: String(e?.role || "").trim(),
            subtitle: String(e?.subtitle || "").trim(),
            location: String(e?.location || "").trim(),
            startDate: String(e?.startDate || "").trim(),
            endDate: String(e?.endDate || "").trim(),
            current: Boolean(e?.current),
            bullets: sanitizeStringArray(e?.bullets, 8),
          }))
        : [],
      projectsTitle: String(d.projectsTitle || "RELEVANT PROJECTS").trim(),
      projects: Array.isArray(d.projects)
        ? d.projects.map((p) => ({
            name: String(p?.name || "").trim(),
            role: String(p?.role || "").trim(),
            date: String(p?.date || "").trim(),
            subtitle: String(p?.subtitle || "").trim(),
            link: String(p?.link || "").trim(),
            techStack: sanitizeStringArray(p?.techStack, 10),
            description: String(p?.description || "").trim(),
            bullets: sanitizeStringArray(p?.bullets, 6),
          }))
        : [],
      education: Array.isArray(d.education)
        ? d.education.map((ed) => ({
            school: String(ed?.school || "").trim(),
            degree: String(ed?.degree || "").trim(),
            field: String(ed?.field || "").trim(),
            location: String(ed?.location || "").trim(),
            startDate: String(ed?.startDate || "").trim(),
            endDate: String(ed?.endDate || "").trim(),
            gpa: String(ed?.gpa || "").trim(),
            highlights: sanitizeStringArray(ed?.highlights, 4),
          }))
        : [],
      achievements: sanitizeStringArray(d.achievements, 8),
    },
  };
}

async function analyzeJobMatch({
  resume,
  jobTitle,
  company,
  jobDescription,
  model,
}) {
  const { matched, missing, deterministicScore } = matchResumeKeywords(
    resume,
    jobDescription
  );
  const resumeText = serializeResumeText(resume);

  const system =
    "You are an ATS job-matching engine. Compare a candidate's resume against a job description accurately. Do not claim keywords are matched unless present in the resume. Return strict JSON.";
  const prompt = `Job Title: ${jobTitle || "Target Role"}
Company: ${company || "Target Company"}

Job Description:
${jobDescription}

Candidate Resume:
${resumeText}

Baseline Keyword Scan:
- Found in resume: ${matched.join(", ") || "None"}
- Missing from resume: ${missing.join(", ") || "None"}

Return JSON with this exact schema:
{
  "matchScore": 0-100 integer representing realistic overall job alignment,
  "matchedKeywords": ["key skills/terms clearly present in the resume"],
  "missingKeywords": ["important keywords/qualifications from the JD missing in the resume"],
  "recommendations": [
    "Concrete actionable change 1",
    "Concrete actionable change 2",
    "Concrete actionable change 3"
  ],
  "tailoredSummary": "A rewritten 3-sentence resume summary/objective tailored specifically to this job description using only truthful candidate background."
}`;

  const result = await generateJson({
    system,
    prompt,
    model,
    temperature: 0.25,
    maxTokens: 1800,
  });
  const d = result.data || {};
  const llmScore = clampScore(d.matchScore, deterministicScore);
  const blendedScore = clampScore(
    Math.round(llmScore * 0.7 + deterministicScore * 0.3),
    llmScore
  );

  const mergedMatched = Array.from(
    new Set([...matched, ...sanitizeStringArray(d.matchedKeywords, 25)])
  ).slice(0, 25);
  const matchedLower = new Set(mergedMatched.map((k) => k.toLowerCase()));
  const mergedMissing = Array.from(
    new Set([...missing, ...sanitizeStringArray(d.missingKeywords, 25)])
  )
    .filter((k) => !matchedLower.has(k.toLowerCase()))
    .slice(0, 25);

  return {
    model: result.model,
    jobTitle: jobTitle || "",
    company: company || "",
    jobDescription,
    matchScore: blendedScore,
    matchedKeywords: mergedMatched,
    missingKeywords: mergedMissing,
    recommendations: sanitizeStringArray(d.recommendations, 8),
    tailoredSummary: String(d.tailoredSummary || "").trim(),
    matchedAt: new Date(),
  };
}

async function scoreResume({ resume, targetRole, model }) {
  const baseline = computeBaselineMetrics(resume);
  const role =
    targetRole ||
    resume?.targetRole ||
    resume?.personalInfo?.headline ||
    "General Professional";
  const resumeText = serializeResumeText(resume);

  const system =
    "You are an expert ATS and hiring manager reviewer. Evaluate the resume across Relevance, Readability, Structure, and Completeness (each 0-100). Be realistic, constructive, and concrete. Return strict JSON.";
  const prompt = `Target Role: ${role}

Deterministic Metrics:
${JSON.stringify(baseline.stats)}
Baseline Structural Estimate: completeness=${baseline.completeness}, structure=${baseline.structure}, readability=${baseline.readability}

Resume Content:
${resumeText || "(Empty resume)"}

Return JSON with this exact schema:
{
  "relevance": 0-100 integer,
  "readability": 0-100 integer,
  "structure": 0-100 integer,
  "completeness": 0-100 integer,
  "strengths": ["Specific strength 1", "Specific strength 2", "Specific strength 3"],
  "improvements": [
    { "area": "Relevance | Readability | Structure | Completeness", "priority": "High | Medium | Low", "suggestion": "Concrete fix" }
  ],
  "summaryNote": "2-sentence executive assessment"
}`;

  const result = await generateJson({
    system,
    prompt,
    model,
    temperature: 0.25,
    maxTokens: 1600,
  });
  const d = result.data || {};

  const relevance = clampScore(d.relevance, 65);
  const readability = clampScore(
    Math.round(
      (clampScore(d.readability, baseline.readability) + baseline.readability) / 2
    ),
    baseline.readability
  );
  const structure = clampScore(
    Math.round(
      (clampScore(d.structure, baseline.structure) + baseline.structure) / 2
    ),
    baseline.structure
  );
  const completeness = clampScore(
    Math.round(
      (clampScore(d.completeness, baseline.completeness) + baseline.completeness) / 2
    ),
    baseline.completeness
  );
  const overall = clampScore(
    Math.round(
      relevance * 0.3 + readability * 0.25 + structure * 0.2 + completeness * 0.25
    )
  );

  const improvements = Array.isArray(d.improvements)
    ? d.improvements
        .filter((i) => i && i.suggestion)
        .slice(0, 8)
        .map((i) => ({
          area: String(i.area || "General").trim(),
          priority: String(i.priority || "Medium").trim(),
          suggestion: String(i.suggestion || "").trim(),
        }))
    : [];

  return {
    model: result.model,
    overall,
    relevance,
    readability,
    structure,
    completeness,
    strengths: sanitizeStringArray(d.strengths, 6),
    improvements,
    summaryNote: String(d.summaryNote || "").trim(),
    evaluatedAt: new Date(),
  };
}

async function generateCoverLetter({
  resume,
  companyName,
  hiringManager = "Hiring Manager",
  jobTitle,
  jobDescription,
  tone = "professional",
  model,
}) {
  const resumeText = serializeResumeText(resume);
  const candidateName = resume?.personalInfo?.fullName || "Candidate";

  const system =
    "You are an executive career coach. Write a compelling, tailored, human-sounding cover letter body (3-4 cohesive paragraphs, 240-360 words) connecting the candidate's real achievements from their resume to the target role. Output ONLY the cover letter text starting with the salutation and ending with a sign-off and the candidate's name. Do not wrap in markdown or add preambles.";

  const prompt = `Candidate Name: ${candidateName}
Hiring Manager: ${hiringManager || "Hiring Manager"}
Company: ${companyName || "Target Company"}
Job Title: ${jobTitle || resume?.targetRole || "Target Role"}
Tone: ${tone}

Job Description:
${
  jobDescription ||
  "Not provided — focus on strong engineering/problem-solving alignment for the job title."
}

Candidate Resume:
${resumeText || "No detailed resume provided yet; craft a clean adaptable letter based on the role."}`;

  const result = await generateChat({
    system,
    prompt,
    model,
    temperature: 0.45,
    maxTokens: 1200,
    jsonMode: false,
  });

  return {
    model: result.model,
    content: result.content,
  };
}

async function generateProjectBulletsFromGitHub({
  githubUrl,
  projectName,
  techStack = [],
  targetRole,
  model,
}) {
  const repoInfo = await fetchGitHubRepoContext(githubUrl);
  const stackHint = Array.from(
    new Set([
      ...(Array.isArray(techStack) ? techStack : []),
      ...(repoInfo.languages || []),
      ...(repoInfo.topics || []),
    ])
  )
    .filter(Boolean)
    .slice(0, 12);

  const system =
    "You are an expert technical resume writer. Summarize a public GitHub repository into exactly 2 concise, high-impact ATS resume bullet points starting with strong past-tense action verbs. Mention concrete features, architecture, and technologies visible in the repository context. Do not invent fake metrics, percentages, or user counts. Return strict JSON.";

  const prompt = `Target Role: ${targetRole || "Software Engineer"}
Project Title Hint: ${projectName || repoInfo.name}
GitHub Repository: ${repoInfo.fullName} (${repoInfo.url})
Description: ${repoInfo.description || "None provided"}
Languages / Stack: ${stackHint.join(", ") || repoInfo.primaryLanguage || "Not specified"}
README Excerpt:
${repoInfo.readmeExcerpt || "No README available; rely on repository name, description, and languages."}

Return JSON with this exact schema:
{
  "suggestedName": "Readable project name",
  "suggestedTechStack": ["Up to 6 core technologies used in this repository"],
  "bullets": [
    "Action-verb resume bullet 1 describing what was built and key architecture/features (14-24 words).",
    "Action-verb resume bullet 2 describing technical implementation, APIs/UI/database/tooling, or workflow impact (14-24 words)."
  ]
}`;

  const result = await generateJson({
    system,
    prompt,
    model,
    temperature: 0.3,
    maxTokens: 900,
  });

  const cleanBullets = sanitizeStringArray(result.data?.bullets, 2).map((b) =>
    b.replace(/^[•\-*]\s*/, "")
  );

  return {
    model: result.model,
    repo: {
      fullName: repoInfo.fullName,
      name: repoInfo.name,
      url: repoInfo.url,
      homepage: repoInfo.homepage,
    },
    suggestedName: String(result.data?.suggestedName || repoInfo.name || "").trim(),
    suggestedTechStack: sanitizeStringArray(
      result.data?.suggestedTechStack?.length ? result.data.suggestedTechStack : stackHint,
      6
    ),
    bullets: cleanBullets,
  };
}

module.exports = {
  serializeResumeText,
  extractKeywordsFromJD,
  matchResumeKeywords,
  computeBaselineMetrics,
  generateSummary,
  enhanceExperienceBullets,
  generateProjectBulletsFromGitHub,
  suggestSkills,
  generateFullDraft,
  analyzeJobMatch,
  scoreResume,
  generateCoverLetter,
};

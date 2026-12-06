export const TEMPLATES = [
  {
    id: "ats",
    name: "ATS-Friendly Executive",
    tagline: "2-column skills table, Objective, clickable GitHub/Demo links & Achievements",
  },
  {
    id: "modern",
    name: "Modern Two-Column",
    tagline: "Accent sidebar for skills & education alongside impact bullets",
  },
  {
    id: "classic",
    name: "Classic Executive",
    tagline: "Traditional serif single-column ATS standard",
  },
  {
    id: "minimal",
    name: "Minimalist Tech",
    tagline: "Clean sans-serif layout with scannable skill pills",
  },
  {
    id: "bold",
    name: "Bold Accent",
    tagline: "High-contrast header banner for immediate visual authority",
  },
];

export const ACCENT_COLORS = [
  { name: "Royal Blue", value: "#1d4ed8" },
  { name: "Cobalt Blue", value: "#2563eb" },
  { name: "Indigo", value: "#4f46e5" },
  { name: "Emerald", value: "#059669" },
  { name: "Deep Teal", value: "#0d9488" },
  { name: "Crimson", value: "#be123c" },
  { name: "Obsidian Slate", value: "#0f172a" },
];

export const FONT_SIZE_PRESETS = [
  { label: "Compact", value: 90 },
  { label: "Standard", value: 100 },
  { label: "Comfortable", value: 110 },
  { label: "Large", value: 120 },
];

export function clampFontSize(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 100;
  return Math.min(125, Math.max(80, Math.round(num)));
}

export const SECTION_ORDER_META = {
  summary: { id: "summary", label: "Summary / Objective" },
  education: { id: "education", label: "Education" },
  skills: { id: "skills", label: "Skills" },
  experience: { id: "experience", label: "Work Experience" },
  projects: { id: "projects", label: "Projects" },
  achievements: { id: "achievements", label: "Achievements" },
  certifications: { id: "certifications", label: "Certifications" },
  languages: { id: "languages", label: "Languages" },
};

const VALID_SECTION_IDS = Object.keys(SECTION_ORDER_META);

export const TEMPLATE_DEFAULT_SECTION_ORDERS = {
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

export const SECTION_ORDER_PRESETS = [
  {
    id: "student",
    label: "Student / Fresher",
    order: [
      "summary",
      "education",
      "achievements",
      "skills",
      "projects",
      "experience",
      "certifications",
      "languages",
    ],
  },
  {
    id: "experienced",
    label: "Experienced",
    order: [
      "summary",
      "experience",
      "skills",
      "projects",
      "education",
      "achievements",
      "certifications",
      "languages",
    ],
  },
];

export function resolveSectionOrder(rawOrder, template = "ats") {
  const defaults =
    TEMPLATE_DEFAULT_SECTION_ORDERS[template] || TEMPLATE_DEFAULT_SECTION_ORDERS.ats;
  const validSet = new Set(VALID_SECTION_IDS);
  const input = Array.isArray(rawOrder) ? rawOrder.filter((id) => validSet.has(id)) : [];
  const source = input.length > 0 ? input : defaults;
  const deduped = Array.from(new Set(source));
  for (const id of defaults) {
    if (!deduped.includes(id)) deduped.push(id);
  }
  return deduped;
}

export function createEmptyResume(user) {
  return {
    title: "New Resume",
    template: "ats",
    accentColor: "#1d4ed8",
    fontSize: 100,
    sectionOrder: [],
    targetRole: user?.targetRole || "Full-Stack Software Engineer",
    summaryHeading: "PROFESSIONAL SUMMARY",
    projectsTitle: "PROJECTS",
    achievementsTitle: "HONORS & ACHIEVEMENTS",
    personalInfo: {
      fullName: user?.name || "",
      headline: user?.targetRole || "",
      email: user?.email || "",
      phone: "",
      location: "",
      website: "",
      linkedin: "",
      github: "",
    },
    summary: "",
    skills: [{ category: "Core Skills", items: [] }],
    experience: [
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
    projects: [],
    education: [
      {
        school: "",
        degree: "",
        field: "",
        location: "",
        startDate: "",
        endDate: "",
        gpa: "",
        highlights: [],
      },
    ],
    certifications: [],
    achievements: [],
    languages: [],
  };
}

export function createKuvaleshPreset() {
  return {
    title: "Kuvalesh C D — Hyperlinked Resume",
    template: "ats",
    accentColor: "#1d4ed8",
    targetRole: "Full Stack AI Developer",
    summaryHeading: "PROFESSIONAL SUMMARY",
    projectsTitle: "PROJECTS",
    achievementsTitle: "HONORS & ACHIEVEMENTS",
    personalInfo: {
      fullName: "KUVALESH C D",
      headline: "Information Science Undergraduate · Full Stack AI Developer",
      email: "kuvaleshcd@gmail.com",
      phone: "+91 73383 74900",
      location: "Bengaluru, Karnataka",
      website: "https://kuvalesh.netlify.app",
      linkedin: "",
      github: "kuvaleshcd-hue",
    },
    summary:
      "Information Science undergraduate with hands-on technical experience in speech processing, Natural Language Processing (NLP), and full-stack AI system development. Proven track record building end-to-end multi-language voice pipelines, local LLM orchestration tools, and machine learning REST APIs.",
    education: [
      {
        school: "Ghousia College of Engineering, VTU, Bengaluru",
        degree: "Bachelor of Engineering (B.E.) in Information Science",
        field: "",
        location: "",
        startDate: "2023",
        endDate: "2027",
        gpa: "",
        highlights: [],
      },
    ],
    skills: [
      {
        category: "Speech & Audio",
        items: [
          "Speech-to-Text (STT)",
          "Text-to-Speech (TTS) pipelines",
          "Sarvam AI Suite (Saaras, Bulbul, Translate)",
          "FFmpeg audio processing",
          "PyAudio",
          "PyDub",
          "Diarization concepts",
        ],
      },
      {
        category: "Programming Languages",
        items: ["Python", "JavaScript", "Go", "C"],
      },
      {
        category: "Backend & APIs",
        items: [
          "FastAPI",
          "Flask",
          "Node.js",
          "REST APIs",
          "WebSockets",
          "OAuth 2.0",
          "Google Calendar API",
          "Gmail API",
        ],
      },
      {
        category: "Frontend & UI",
        items: [
          "React",
          "Streamlit",
          "HTML5",
          "CSS3",
          "Chrome Extensions (Manifest V3)",
          "Chart.js",
          "Leaflet",
        ],
      },
      {
        category: "Tools & Infrastructure",
        items: [
          "Git",
          "GitHub",
          "Docker (basic)",
          "VS Code",
          "Jupyter Notebook",
          "Streamlit Cloud",
          "Antigravity",
        ],
      },
    ],
    experience: [
      {
        company: "OmniIDE, Bengaluru",
        role: "Full Stack AI Developer Intern",
        subtitle: "",
        location: "",
        startDate: "2026",
        endDate: "Present",
        current: true,
        bullets: [
          "Architect and engineer open-source, local-native AI infrastructure in collaboration with the founder.",
          "Develop AI agent orchestration frameworks and developer tooling optimized for local LLM deployment.",
          "Implement full-stack features connecting backend agent runtimes with responsive user interfaces.",
        ],
      },
      {
        company: "Elevate Labs",
        role: "Cybersecurity Intern",
        subtitle: "",
        location: "",
        startDate: "May 2026",
        endDate: "Jul 2026",
        current: false,
        bullets: [
          "Awarded Best Performer Award for contributions to organizational security tooling.",
          "Engineered a Honeypot Server utilizing Flask, Paramiko SSH, and Fail2ban to intercept and analyze unauthorized access attempts.",
          "Built a real-time SOC dashboard and automated Log Analyzer for tracking threat vectors.",
        ],
      },
    ],
    projects: [
      {
        name: "Sarvam VideoDubber – AI Multi-Language Video Dubbing Pipeline",
        role: "",
        date: "2025 – 2026",
        subtitle: "",
        link: "https://github.com/kuvaleshcd-hue/Sarvam-VideoDubber",
        demoLink: "",
        techStack: [],
        description: "",
        bullets: [
          "Engineered an automated, end-to-end dubbing pipeline translating content across 16 Indian languages using Saaras v3 (STT), Sarvam-Translate, and Bulbul v3 (TTS).",
          "Integrated FFmpeg atempo audio synchronization, automated subtitle overlay generation, SRT export, and multi-threaded batch dubbing.",
          "Deployed web application on Streamlit Cloud; shortlisted for the offline round at Sarvam AI Buildin' Hours Hackathon, Bengaluru; authored evaluation paper preparing for IEEE INDICON 2026.",
        ],
      },
      {
        name: "AEGIS – OS-Level Process Isolation & Sandbox Framework",
        role: "",
        date: "",
        subtitle: "",
        link: "https://github.com/kuvaleshcd-hue/AEGIS",
        demoLink: "",
        techStack: [],
        description: "",
        bullets: [
          "Programmed a low-level OS process isolation and sandboxing architecture in Go to restrict untrusted binary execution.",
          "Designed an administrative SOC monitoring dashboard using React for telemetry visualization.",
        ],
      },
      {
        name: "Hanu Agri – AI Agricultural Demand Prediction System",
        role: "",
        date: "2025",
        subtitle: "",
        link: "https://github.com/kuvaleshcd-hue/Hanu-Agri",
        demoLink: "https://kuvalesh.netlify.app",
        techStack: [],
        description: "",
        bullets: [
          "Developed and integrated 7 Scikit-learn machine learning models for crop recommendation, disease detection, price forecasting, fertilizer guidance, demand-supply analysis, profitability estimation, and weather advisory.",
          "Exposed inference pipelines via Flask REST APIs, interfacing with a vanilla JavaScript, Chart.js, and Leaflet interactive map interface.",
        ],
      },
      {
        name: "Vision Films – Production Studio Web Platform",
        role: "",
        date: "2025",
        subtitle: "",
        link: "https://github.com/kuvaleshcd-hue/Vision-Films",
        demoLink: "https://kuvalesh.netlify.app",
        techStack: [],
        description: "",
        bullets: [
          "Developed a responsive commercial photography and videography portfolio platform utilizing modern CSS animations and smooth-scroll navigation.",
        ],
      },
    ],
    certifications: [],
    achievements: [
      "Shortlisted, ARTPARK / IISc TIR Incubation Program (Zivana AI – YOLOv8 CCTV security system for Indian SMEs)",
      "Top 5 Finalist, Google Developer Group National-Level Hackathon, Bengaluru",
      "Recipient, Best Performer Award at Elevate Labs",
      "Member, E-Cell IIT Bombay",
      "Certified Participant, JLC Hack[AI]thon 2.0",
    ],
    languages: ["Kannada (Native)", "English (Fluent)", "Hindi"],
  };
}

export function createSampleResume(user) {
  const preset = createKuvaleshPreset();
  return {
    ...preset,
    title: user?.name ? `${user.name} — AI Resume` : preset.title,
    personalInfo: {
      ...preset.personalInfo,
      fullName: user?.name ? user.name.toUpperCase() : preset.personalInfo.fullName,
      email: user?.email || preset.personalInfo.email,
    },
  };
}

const mongoose = require("mongoose");

const experienceSchema = new mongoose.Schema(
  {
    company: { type: String, default: "", trim: true },
    role: { type: String, default: "", trim: true },
    subtitle: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    startDate: { type: String, default: "", trim: true },
    endDate: { type: String, default: "", trim: true },
    current: { type: Boolean, default: false },
    bullets: { type: [String], default: [] },
  },
  { _id: false }
);

const educationSchema = new mongoose.Schema(
  {
    school: { type: String, default: "", trim: true },
    degree: { type: String, default: "", trim: true },
    field: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    startDate: { type: String, default: "", trim: true },
    endDate: { type: String, default: "", trim: true },
    gpa: { type: String, default: "", trim: true },
    highlights: { type: [String], default: [] },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, default: "", trim: true },
    role: { type: String, default: "", trim: true },
    date: { type: String, default: "", trim: true },
    subtitle: { type: String, default: "", trim: true },
    link: { type: String, default: "", trim: true },
    demoLink: { type: String, default: "", trim: true },
    techStack: { type: [String], default: [] },
    description: { type: String, default: "", trim: true },
    bullets: { type: [String], default: [] },
  },
  { _id: false }
);

const skillGroupSchema = new mongoose.Schema(
  {
    category: { type: String, default: "Core Skills", trim: true },
    items: { type: [String], default: [] },
  },
  { _id: false }
);

const certificationSchema = new mongoose.Schema(
  {
    name: { type: String, default: "", trim: true },
    issuer: { type: String, default: "", trim: true },
    date: { type: String, default: "", trim: true },
    credentialId: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const resumeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      default: "Untitled Resume",
      trim: true,
    },
    template: {
      type: String,
      enum: ["ats", "classic", "modern", "minimal", "bold"],
      default: "ats",
    },
    accentColor: {
      type: String,
      default: "#1d4ed8",
    },
    fontSize: {
      type: Number,
      min: 80,
      max: 125,
      default: 100,
    },
    sectionOrder: {
      type: [String],
      default: [],
    },
    targetRole: {
      type: String,
      default: "",
      trim: true,
    },
    summaryHeading: {
      type: String,
      default: "OBJECTIVE",
      trim: true,
    },
    projectsTitle: {
      type: String,
      default: "Projects",
      trim: true,
    },
    achievementsTitle: {
      type: String,
      default: "PUBLICATIONS & ACHIEVEMENTS",
      trim: true,
    },
    personalInfo: {
      fullName: { type: String, default: "", trim: true },
      headline: { type: String, default: "", trim: true },
      email: { type: String, default: "", trim: true },
      phone: { type: String, default: "", trim: true },
      location: { type: String, default: "", trim: true },
      website: { type: String, default: "", trim: true },
      linkedin: { type: String, default: "", trim: true },
      github: { type: String, default: "", trim: true },
    },
    summary: {
      type: String,
      default: "",
    },
    skills: {
      type: [skillGroupSchema],
      default: [],
    },
    experience: {
      type: [experienceSchema],
      default: [],
    },
    education: {
      type: [educationSchema],
      default: [],
    },
    projects: {
      type: [projectSchema],
      default: [],
    },
    certifications: {
      type: [certificationSchema],
      default: [],
    },
    achievements: {
      type: [String],
      default: [],
    },
    languages: {
      type: [String],
      default: [],
    },
    aiScore: {
      overall: { type: Number, default: null },
      relevance: { type: Number, default: null },
      readability: { type: Number, default: null },
      structure: { type: Number, default: null },
      completeness: { type: Number, default: null },
      strengths: { type: [String], default: [] },
      improvements: {
        type: [
          {
            area: String,
            priority: String,
            suggestion: String,
          },
        ],
        default: [],
      },
      summaryNote: { type: String, default: "" },
      evaluatedAt: { type: Date, default: null },
    },
    lastJobMatch: {
      jobTitle: { type: String, default: "" },
      company: { type: String, default: "" },
      jobDescription: { type: String, default: "" },
      matchScore: { type: Number, default: null },
      matchedKeywords: { type: [String], default: [] },
      missingKeywords: { type: [String], default: [] },
      recommendations: { type: [String], default: [] },
      tailoredSummary: { type: String, default: "" },
      matchedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Resume", resumeSchema);

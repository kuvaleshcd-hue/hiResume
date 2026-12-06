const Resume = require("../models/Resume");
const CoverLetter = require("../models/CoverLetter");
const { checkAiHealth, getDefaultModel } = require("../services/aiService");
const atsService = require("../services/atsService");

const resolveResumeContext = async (req) => {
  if (req.body.resume && typeof req.body.resume === "object") {
    return { resume: req.body.resume, savedDoc: null };
  }
  if (req.body.resumeId) {
    const savedDoc = await Resume.findOne({
      _id: req.body.resumeId,
      user: req.user._id,
    });
    if (savedDoc) {
      return { resume: savedDoc.toObject(), savedDoc };
    }
  }
  return { resume: {}, savedDoc: null };
};

const resolveModel = (req) =>
  req.body?.model || req.user?.preferredModel || getDefaultModel();

const getAiStatus = async (req, res, next) => {
  try {
    const status = await checkAiHealth();
    res.json(status);
  } catch (error) {
    next(error);
  }
};

const generateSummary = async (req, res, next) => {
  try {
    const { resume } = await resolveResumeContext(req);
    const result = await atsService.generateSummary({
      resume,
      targetRole: req.body.targetRole,
      tone: req.body.tone,
      model: resolveModel(req),
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
};

const enhanceBullets = async (req, res, next) => {
  try {
    const result = await atsService.enhanceExperienceBullets({
      role: req.body.role,
      company: req.body.company,
      rawNotes: req.body.rawNotes,
      bullets: req.body.bullets,
      targetRole: req.body.targetRole,
      model: resolveModel(req),
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
};

const generateProjectBullets = async (req, res, next) => {
  try {
    const { githubUrl, projectName, techStack, targetRole } = req.body;
    if (!githubUrl || !String(githubUrl).trim()) {
      return res
        .status(400)
        .json({ error: "Please enter a GitHub repository URL first." });
    }

    const result = await atsService.generateProjectBulletsFromGitHub({
      githubUrl,
      projectName,
      techStack,
      targetRole,
      model: resolveModel(req),
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
};

const suggestSkills = async (req, res, next) => {
  try {
    const { resume } = await resolveResumeContext(req);
    const result = await atsService.suggestSkills({
      targetRole: req.body.targetRole,
      resume,
      model: resolveModel(req),
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
};

const generateDraft = async (req, res, next) => {
  try {
    const result = await atsService.generateFullDraft({
      fullName: req.body.fullName || req.user?.name,
      targetRole: req.body.targetRole,
      experienceLevel: req.body.experienceLevel,
      backgroundNotes: req.body.backgroundNotes,
      skillsHint: req.body.skillsHint,
      githubUrl: req.body.githubUrl,
      model: resolveModel(req),
    });
    res.json(result);
  } catch (error) {
    next(error);
  }
};

const matchJobDescription = async (req, res, next) => {
  try {
    const { jobDescription, jobTitle, company, resumeId } = req.body;
    if (!jobDescription || !String(jobDescription).trim()) {
      return res
        .status(400)
        .json({ error: "Please paste a job description to analyze." });
    }

    const { resume, savedDoc } = await resolveResumeContext(req);
    const match = await atsService.analyzeJobMatch({
      resume,
      jobTitle,
      company,
      jobDescription,
      model: resolveModel(req),
    });

    if (savedDoc || resumeId) {
      const targetDoc =
        savedDoc || (await Resume.findOne({ _id: resumeId, user: req.user._id }));
      if (targetDoc) {
        targetDoc.lastJobMatch = {
          jobTitle: match.jobTitle,
          company: match.company,
          jobDescription: match.jobDescription,
          matchScore: match.matchScore,
          matchedKeywords: match.matchedKeywords,
          missingKeywords: match.missingKeywords,
          recommendations: match.recommendations,
          tailoredSummary: match.tailoredSummary,
          matchedAt: match.matchedAt,
        };
        await targetDoc.save();
      }
    }

    res.json(match);
  } catch (error) {
    next(error);
  }
};

const scoreResume = async (req, res, next) => {
  try {
    const { resumeId, targetRole } = req.body;
    const { resume, savedDoc } = await resolveResumeContext(req);
    const score = await atsService.scoreResume({
      resume,
      targetRole,
      model: resolveModel(req),
    });

    if (savedDoc || resumeId) {
      const targetDoc =
        savedDoc || (await Resume.findOne({ _id: resumeId, user: req.user._id }));
      if (targetDoc) {
        targetDoc.aiScore = {
          overall: score.overall,
          relevance: score.relevance,
          readability: score.readability,
          structure: score.structure,
          completeness: score.completeness,
          strengths: score.strengths,
          improvements: score.improvements,
          summaryNote: score.summaryNote,
          evaluatedAt: score.evaluatedAt,
        };
        await targetDoc.save();
      }
    }

    res.json(score);
  } catch (error) {
    next(error);
  }
};

const generateCoverLetter = async (req, res, next) => {
  try {
    const { companyName, hiringManager, jobTitle, jobDescription, tone, save } =
      req.body;
    const { resume, savedDoc } = await resolveResumeContext(req);
    const generated = await atsService.generateCoverLetter({
      resume,
      companyName,
      hiringManager,
      jobTitle,
      jobDescription,
      tone,
      model: resolveModel(req),
    });

    let coverLetter = null;
    if (save) {
      const p = resume?.personalInfo || {};
      coverLetter = await CoverLetter.create({
        user: req.user._id,
        resume: savedDoc?._id || req.body.resumeId || null,
        title: `${jobTitle || "Cover Letter"}${
          companyName ? ` — ${companyName}` : ""
        }`,
        companyName: companyName || "",
        hiringManager: hiringManager || "Hiring Manager",
        jobTitle: jobTitle || "",
        jobDescription: jobDescription || "",
        tone: tone || "professional",
        senderInfo: {
          fullName: p.fullName || req.user.name || "",
          email: p.email || req.user.email || "",
          phone: p.phone || "",
          location: p.location || "",
          linkedin: p.linkedin || "",
        },
        content: generated.content,
      });
    }

    res.json({
      model: generated.model,
      content: generated.content,
      ...(coverLetter ? { coverLetter } : {}),
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAiStatus,
  generateSummary,
  enhanceBullets,
  generateProjectBullets,
  suggestSkills,
  generateDraft,
  matchJobDescription,
  scoreResume,
  generateCoverLetter,
};

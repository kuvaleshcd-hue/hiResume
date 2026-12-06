const Resume = require("../models/Resume");
const { buildResumeHtml } = require("../services/templateHtmlService");
const { renderHtmlToPdfBuffer } = require("../services/pdfService");

const listResumes = async (req, res, next) => {
  try {
    const resumes = await Resume.find({ user: req.user._id }).sort({ updatedAt: -1 });
    res.json({ resumes });
  } catch (error) {
    next(error);
  }
};

const getResume = async (req, res, next) => {
  try {
    const resume = await Resume.findOne({ _id: req.params.id, user: req.user._id });
    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }
    res.json({ resume });
  } catch (error) {
    next(error);
  }
};

const createResume = async (req, res, next) => {
  try {
    const payload = { ...req.body, user: req.user._id };
    if (!payload.personalInfo) {
      payload.personalInfo = {
        fullName: req.user.name || "",
        email: req.user.email || "",
      };
    }
    const resume = await Resume.create(payload);
    res.status(201).json({ resume });
  } catch (error) {
    next(error);
  }
};

const updateResume = async (req, res, next) => {
  try {
    const allowedFields = [
      "title",
      "template",
      "accentColor",
      "fontSize",
      "sectionOrder",
      "targetRole",
      "summaryHeading",
      "projectsTitle",
      "achievementsTitle",
      "personalInfo",
      "summary",
      "skills",
      "experience",
      "education",
      "projects",
      "certifications",
      "achievements",
    ];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const resume = await Resume.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!resume) {
      return res.status(404).json({ error: "Resume not found." });
    }
    res.json({ resume });
  } catch (error) {
    next(error);
  }
};

const duplicateResume = async (req, res, next) => {
  try {
    const original = await Resume.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).lean();
    if (!original) {
      return res.status(404).json({ error: "Resume not found." });
    }
    const { _id, createdAt, updatedAt, __v, ...rest } = original;
    const copy = await Resume.create({
      ...rest,
      user: req.user._id,
      title: `${original.title || "Resume"} (Copy)`,
    });
    res.status(201).json({ resume: copy });
  } catch (error) {
    next(error);
  }
};

const deleteResume = async (req, res, next) => {
  try {
    const deleted = await Resume.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ error: "Resume not found." });
    }
    res.json({ message: "Resume deleted successfully." });
  } catch (error) {
    next(error);
  }
};

const exportResumePdf = async (req, res, next) => {
  try {
    let resumeData;
    if (req.params.id) {
      resumeData = await Resume.findOne({
        _id: req.params.id,
        user: req.user._id,
      }).lean();
      if (!resumeData) {
        return res.status(404).json({ error: "Resume not found." });
      }
    } else {
      resumeData = req.body?.resume || req.body;
      if (!resumeData || typeof resumeData !== "object") {
        return res
          .status(400)
          .json({ error: "Resume data is required for PDF export." });
      }
    }

    const html = buildResumeHtml(resumeData);
    const pdfBuffer = await renderHtmlToPdfBuffer(html);
    const baseName = String(
      resumeData.personalInfo?.fullName || resumeData.title || "resume"
    )
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${baseName || "resume"}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  listResumes,
  getResume,
  createResume,
  updateResume,
  duplicateResume,
  deleteResume,
  exportResumePdf,
};

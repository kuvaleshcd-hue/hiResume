const express = require("express");
const {
  getAiStatus,
  generateSummary,
  enhanceBullets,
  generateProjectBullets,
  suggestSkills,
  generateDraft,
  matchJobDescription,
  scoreResume,
  generateCoverLetter,
} = require("../controllers/aiController");
const { protect } = require("../middleware/authMiddleware");
const { aiLimiter } = require("../middleware/rateLimitMiddleware");

const router = express.Router();

router.get("/status", getAiStatus);

router.use(protect, aiLimiter);
router.post("/summary", generateSummary);
router.post("/bullets", enhanceBullets);
router.post("/project-bullets", generateProjectBullets);
router.post("/skills", suggestSkills);
router.post("/draft", generateDraft);
router.post("/job-match", matchJobDescription);
router.post("/score", scoreResume);
router.post("/cover-letter", generateCoverLetter);

module.exports = router;

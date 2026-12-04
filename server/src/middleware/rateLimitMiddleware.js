const rateLimit = require("express-rate-limit");

const createRateLimiter = ({ windowMs, max, message, skip }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: message },
    ...(skip ? { skip } : {}),
  });

const generalApiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: "Too many requests from this IP. Please try again in a few minutes.",
  skip: (req) => req.path === "/health",
});

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: "Too many authentication attempts. Please wait 15 minutes and try again.",
});

const aiLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: "AI request rate limit reached. Please wait a few minutes before retrying.",
  skip: (req) => req.path === "/status",
});

module.exports = {
  generalApiLimiter,
  authLimiter,
  aiLimiter,
};

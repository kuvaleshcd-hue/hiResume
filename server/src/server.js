const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const mongoose = require("mongoose");
require("dotenv").config();

const connectDB = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const resumeRoutes = require("./routes/resumeRoutes");
const coverLetterRoutes = require("./routes/coverLetterRoutes");
const aiRoutes = require("./routes/aiRoutes");
const { checkAiHealth } = require("./services/aiService");
const { generalApiLimiter } = require("./middleware/rateLimitMiddleware");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

const app = express();

// Trust the first proxy (Render, Railway, Vercel, Nginx) for accurate rate limiting.
app.set("trust proxy", 1);

function buildCorsOriginHandler() {
  const raw = String(process.env.CLIENT_URL || "").trim();
  if (!raw || raw === "*") {
    return true;
  }

  const allowedEntries = raw
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  return (origin, callback) => {
    // Allow non-browser clients (curl, health checks, server-to-server) without an Origin header.
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, "");

    const matched = allowedEntries.some((entry) => {
      if (entry === normalized) return true;
      if (entry.includes("*")) {
        const escaped = entry
          .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
          .replace(/\*/g, "[^.]+");
        return new RegExp(`^${escaped}$`).test(normalized);
      }
      return false;
    });

    if (matched) return callback(null, true);
    const err = new Error(`Origin ${origin} is not allowed by CORS.`);
    err.statusCode = 403;
    return callback(err);
  };
}

app.use(helmet());
app.use(
  cors({
    origin: buildCorsOriginHandler(),
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use("/api", generalApiLimiter);

app.get("/", (req, res) => {
  res.json({ message: "AI Resume Maker API is running!" });
});

app.get("/api/health", async (req, res) => {
  const ai = await checkAiHealth();
  const dbStateMap = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  const dbState = dbStateMap[mongoose.connection.readyState] || "unknown";
  const isHealthy = dbState === "connected";

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? "ok" : "degraded",
    mongodb: dbState,
    ai,
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/resumes", resumeRoutes);
app.use("/api/cover-letters", coverLetterRoutes);
app.use("/api/ai", aiRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5001;

const validateProductionEnv = () => {
  const secret = String(process.env.JWT_SECRET || "").trim();
  const isPlaceholder = !secret || secret === "replace_with_a_long_random_secret";
  if (isPlaceholder) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "JWT_SECRET must be set to a strong random value in production."
      );
    }
    console.warn(
      "[Warning] JWT_SECRET is missing or using the example placeholder."
    );
  }
};

const startServer = async () => {
  validateProductionEnv();
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
};

if (require.main === module) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  });
}

module.exports = app;

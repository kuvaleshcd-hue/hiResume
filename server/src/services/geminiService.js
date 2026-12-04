const axios = require("axios");

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

const CURATED_GEMINI_MODELS = [
  {
    name: "gemini-2.5-flash",
    parameterSize: "Cloud",
    family: "gemini",
    description: "Fast, high-quality default for resumes, JD matching, and cover letters",
  },
  {
    name: "gemini-2.5-pro",
    parameterSize: "Cloud",
    family: "gemini",
    description: "Deep reasoning for complex bullet rewriting and detailed reviews",
  },
  {
    name: "gemini-2.0-flash",
    parameterSize: "Cloud",
    family: "gemini",
    description: "Lightweight high-throughput Gemini model",
  },
];

const getGeminiApiKey = () => String(process.env.GEMINI_API_KEY || "").trim();

const getDefaultGeminiModel = () =>
  String(process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();

const isGeminiConfigured = () => Boolean(getGeminiApiKey());

const isGeminiModelName = (modelName) => /^gemini-/i.test(String(modelName || "").trim());

const resolveGeminiModel = (requestedModel) => {
  const candidate = String(requestedModel || "").trim();
  return isGeminiModelName(candidate) ? candidate : getDefaultGeminiModel();
};

const createGeminiError = (err, modelName) => {
  const error = new Error();
  const status = err.response?.status;
  const apiMessage = err.response?.data?.error?.message;

  if (status === 401 || status === 403) {
    error.statusCode = 502;
    error.message = "Gemini API authentication failed. Check GEMINI_API_KEY on the server.";
    return error;
  }
  if (status === 429) {
    error.statusCode = 429;
    error.message =
      "Gemini API rate limit reached. Please wait a moment and try again.";
    return error;
  }
  if (err.code === "ECONNABORTED") {
    error.statusCode = 504;
    error.message = `Gemini timed out generating a response with ${modelName}. Please try again.`;
    return error;
  }

  error.statusCode = status && status >= 400 ? status : 502;
  error.message = apiMessage || err.message || "Gemini AI generation failed.";
  return error;
};

const checkGeminiHealth = () => {
  const defaultModel = getDefaultGeminiModel();
  if (!isGeminiConfigured()) {
    return {
      available: false,
      provider: "gemini",
      baseUrl: GEMINI_API_BASE,
      defaultModel,
      hasDefaultModel: false,
      models: CURATED_GEMINI_MODELS,
      error: "GEMINI_API_KEY is not configured.",
    };
  }

  const models = CURATED_GEMINI_MODELS.some((m) => m.name === defaultModel)
    ? CURATED_GEMINI_MODELS
    : [
        { name: defaultModel, parameterSize: "Cloud", family: "gemini" },
        ...CURATED_GEMINI_MODELS,
      ];

  return {
    available: true,
    provider: "gemini",
    baseUrl: GEMINI_API_BASE,
    defaultModel,
    hasDefaultModel: true,
    models,
  };
};

const generateGeminiChat = async ({
  system = "",
  prompt,
  model,
  temperature = 0.4,
  maxTokens = 1600,
  jsonMode = false,
}) => {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY is not configured on the server.");
    err.statusCode = 503;
    throw err;
  }

  const selectedModel = resolveGeminiModel(model);
  const startedAt = Date.now();

  const payload = {
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    generationConfig: {
      temperature,
      maxOutputTokens: maxTokens,
      ...(jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };

  try {
    const { data } = await axios.post(
      `${GEMINI_API_BASE}/models/${encodeURIComponent(selectedModel)}:generateContent`,
      payload,
      {
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        timeout: 120000,
      }
    );

    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const content = parts.map((p) => p.text || "").join("").trim();

    if (!content) {
      const finishReason = candidate?.finishReason || "EMPTY";
      const err = new Error(
        `Gemini returned an empty response (reason: ${finishReason}).`
      );
      err.statusCode = 502;
      throw err;
    }

    return {
      provider: "gemini",
      model: selectedModel,
      content,
      evalCount: data?.usageMetadata?.candidatesTokenCount || 0,
      totalDurationMs: Date.now() - startedAt,
    };
  } catch (err) {
    if (err.statusCode && !err.response) throw err;
    throw createGeminiError(err, selectedModel);
  }
};

module.exports = {
  getDefaultGeminiModel,
  isGeminiConfigured,
  isGeminiModelName,
  resolveGeminiModel,
  checkGeminiHealth,
  generateGeminiChat,
};

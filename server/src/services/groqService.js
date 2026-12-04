const axios = require("axios");

const GROQ_API_BASE = "https://api.groq.com/openai/v1";

const CURATED_GROQ_MODELS = [
  {
    name: "llama-3.3-70b-versatile",
    parameterSize: "70B",
    family: "llama",
    description: "High-quality default for resume drafting, JD matching, and scoring",
  },
  {
    name: "llama-3.1-8b-instant",
    parameterSize: "8B",
    family: "llama",
    description: "Ultra-fast lightweight Groq model",
  },
];

const getGroqApiKey = () => String(process.env.GROQ_API_KEY || "").trim();

const getDefaultGroqModel = () =>
  String(process.env.GROQ_MODEL || "llama-3.3-70b-versatile").trim();

const isGroqConfigured = () => Boolean(getGroqApiKey());

// Ollama models use "<name>:<tag>" (e.g. qwen2.5:7b), whereas Groq model IDs do not.
const isGroqModelName = (modelName) => {
  const candidate = String(modelName || "").trim();
  return Boolean(candidate) && !candidate.includes(":");
};

const resolveGroqModel = (requestedModel) => {
  const candidate = String(requestedModel || "").trim();
  return isGroqModelName(candidate) ? candidate : getDefaultGroqModel();
};

const createGroqError = (err, modelName) => {
  const error = new Error();
  const status = err.response?.status;
  const apiMessage = err.response?.data?.error?.message;

  if (status === 401 || status === 403) {
    error.statusCode = 502;
    error.message = "Groq API authentication failed. Check GROQ_API_KEY on the server.";
    return error;
  }
  if (status === 429) {
    error.statusCode = 429;
    error.message =
      "Groq API rate limit reached. Please wait a moment and try again.";
    return error;
  }
  if (err.code === "ECONNABORTED") {
    error.statusCode = 504;
    error.message = `Groq timed out generating a response with ${modelName}. Please try again.`;
    return error;
  }

  error.statusCode = status && status >= 400 ? status : 502;
  error.message = apiMessage || err.message || "Groq AI generation failed.";
  return error;
};

const checkGroqHealth = () => {
  const defaultModel = getDefaultGroqModel();
  if (!isGroqConfigured()) {
    return {
      available: false,
      provider: "groq",
      baseUrl: GROQ_API_BASE,
      defaultModel,
      hasDefaultModel: false,
      models: CURATED_GROQ_MODELS,
      error: "GROQ_API_KEY is not configured.",
    };
  }

  const models = CURATED_GROQ_MODELS.some((m) => m.name === defaultModel)
    ? CURATED_GROQ_MODELS
    : [
        { name: defaultModel, parameterSize: "Cloud", family: "groq" },
        ...CURATED_GROQ_MODELS,
      ];

  return {
    available: true,
    provider: "groq",
    baseUrl: GROQ_API_BASE,
    defaultModel,
    hasDefaultModel: true,
    models,
  };
};

const generateGroqChat = async ({
  system = "",
  prompt,
  model,
  temperature = 0.4,
  maxTokens = 1600,
  jsonMode = false,
}) => {
  const apiKey = getGroqApiKey();
  if (!apiKey) {
    const err = new Error("GROQ_API_KEY is not configured on the server.");
    err.statusCode = 503;
    throw err;
  }

  const selectedModel = resolveGroqModel(model);
  const startedAt = Date.now();

  let systemContent = system;
  if (jsonMode && !/json/i.test(`${system} ${prompt}`)) {
    systemContent = system ? `${system} Respond with valid JSON.` : "Respond with valid JSON.";
  }

  const messages = [];
  if (systemContent) messages.push({ role: "system", content: systemContent });
  messages.push({ role: "user", content: prompt });

  const payload = {
    model: selectedModel,
    messages,
    temperature,
    max_tokens: maxTokens,
    ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
  };

  try {
    const { data } = await axios.post(`${GROQ_API_BASE}/chat/completions`, payload, {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      timeout: 120000,
    });

    const content = String(data?.choices?.[0]?.message?.content || "").trim();
    if (!content) {
      const finishReason = data?.choices?.[0]?.finish_reason || "EMPTY";
      const err = new Error(`Groq returned an empty response (reason: ${finishReason}).`);
      err.statusCode = 502;
      throw err;
    }

    return {
      provider: "groq",
      model: selectedModel,
      content,
      evalCount: data?.usage?.completion_tokens || 0,
      totalDurationMs: Date.now() - startedAt,
    };
  } catch (err) {
    if (err.statusCode && !err.response) throw err;
    throw createGroqError(err, selectedModel);
  }
};

module.exports = {
  getDefaultGroqModel,
  isGroqConfigured,
  isGroqModelName,
  resolveGroqModel,
  checkGroqHealth,
  generateGroqChat,
};

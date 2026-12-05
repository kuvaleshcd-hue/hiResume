const axios = require("axios");

const GROQ_API_BASE = "https://api.groq.com/openai/v1";

const CURATED_GROQ_MODELS = [
  {
    name: "qwen/qwen3.8-27b",
    parameterSize: "27B",
    family: "qwen",
    description: "Fast, accurate default for resume drafting, JD matching, and ATS scoring",
  },
  {
    name: "openai/gpt-oss-20b",
    parameterSize: "20B",
    family: "gpt-oss",
    description: "Fast open-weights model with strong JSON formatting",
  },
  {
    name: "openai/gpt-oss-120b",
    parameterSize: "120B",
    family: "gpt-oss",
    description: "Large reasoning model for complex writing and detailed analysis",
  },
];

const getGroqApiKey = () => String(process.env.GROQ_API_KEY || "").trim();

const getDefaultGroqModel = () =>
  String(process.env.GROQ_MODEL || "qwen/qwen3.8-27b").trim();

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
    const retryAfterSec = Number.parseInt(err.response?.headers?.["retry-after"], 10);
    error.statusCode = 429;
    error.message = Number.isFinite(retryAfterSec) && retryAfterSec > 0
      ? `Groq API rate limit reached. Please wait ~${retryAfterSec}s and try again.`
      : "Groq API rate limit reached. Please wait ~20 seconds and try again.";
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

  const primaryModel = resolveGroqModel(model);
  const candidateModels = Array.from(
    new Set([primaryModel, ...CURATED_GROQ_MODELS.map((m) => m.name)])
  );
  const startedAt = Date.now();

  let systemContent = system;
  if (jsonMode && !/json/i.test(`${system} ${prompt}`)) {
    systemContent = system ? `${system} Respond with valid JSON.` : "Respond with valid JSON.";
  }

  const messages = [];
  if (systemContent) messages.push({ role: "system", content: systemContent });
  messages.push({ role: "user", content: prompt });

  const executeForModel = async (targetModel, useJsonObjectFormat) => {
    const payload = {
      model: targetModel,
      messages,
      temperature,
      max_tokens: maxTokens,
      ...(useJsonObjectFormat ? { response_format: { type: "json_object" } } : {}),
    };

    return axios.post(`${GROQ_API_BASE}/chat/completions`, payload, {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      timeout: 120000,
    });
  };

  let lastErr = null;
  let lastModel = primaryModel;

  for (const candidateModel of candidateModels) {
    lastModel = candidateModel;
    try {
      let response;
      try {
        response = await executeForModel(candidateModel, jsonMode);
      } catch (err) {
        const apiCode = err.response?.data?.error?.code;
        const isJsonValidationError =
          jsonMode &&
          err.response?.status === 400 &&
          (apiCode === "json_validate_failed" ||
            /validate json/i.test(err.response?.data?.error?.message || ""));
        if (!isJsonValidationError) throw err;
        // Retry without strict json_object enforcement so reasoning models can still return parseable JSON.
        response = await executeForModel(candidateModel, false);
      }

      const { data } = response;
      const content = String(data?.choices?.[0]?.message?.content || "").trim();
      if (!content) {
        const finishReason = data?.choices?.[0]?.finish_reason || "EMPTY";
        const emptyErr = new Error(
          `Groq returned an empty response (reason: ${finishReason}).`
        );
        emptyErr.statusCode = 502;
        throw emptyErr;
      }

      return {
        provider: "groq",
        model: candidateModel,
        content,
        evalCount: data?.usage?.completion_tokens || 0,
        totalDurationMs: Date.now() - startedAt,
      };
    } catch (err) {
      lastErr = err;
      const status = err.response?.status;
      const shouldTryNextModel = status === 429 || status === 404;
      if (shouldTryNextModel && candidateModel !== candidateModels[candidateModels.length - 1]) {
        continue;
      }
      if (err.statusCode && !err.response) throw err;
      throw createGroqError(err, candidateModel);
    }
  }

  throw createGroqError(lastErr || new Error("Groq AI generation failed."), lastModel);
};

module.exports = {
  getDefaultGroqModel,
  isGroqConfigured,
  isGroqModelName,
  resolveGroqModel,
  checkGroqHealth,
  generateGroqChat,
};

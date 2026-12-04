const ollamaService = require("./ollamaService");
const geminiService = require("./geminiService");
const { parseJsonFromLLM } = require("../utils/jsonHelper");

const getActiveProvider = () => {
  const configured = String(process.env.AI_PROVIDER || "auto")
    .trim()
    .toLowerCase();

  if (configured === "gemini") return "gemini";
  if (configured === "ollama") return "ollama";
  return geminiService.isGeminiConfigured() ? "gemini" : "ollama";
};

const getDefaultModel = () => {
  const provider = getActiveProvider();
  return provider === "gemini"
    ? geminiService.getDefaultGeminiModel()
    : ollamaService.getDefaultModel();
};

const resolveOllamaModel = (requestedModel) => {
  const candidate = String(requestedModel || "").trim();
  if (!candidate || geminiService.isGeminiModelName(candidate)) {
    return ollamaService.getDefaultModel();
  }
  return candidate;
};

const checkAiHealth = async () => {
  const provider = getActiveProvider();

  if (provider === "gemini") {
    const health = geminiService.checkGeminiHealth();
    if (health.available) return health;

    // In auto mode during local dev, fall back to Ollama health if Gemini key is absent.
    const configured = String(process.env.AI_PROVIDER || "auto").trim().toLowerCase();
    if (configured === "auto" && process.env.NODE_ENV !== "production") {
      const ollamaHealth = await ollamaService.checkOllamaHealth();
      if (ollamaHealth.available) {
        return { provider: "ollama", ...ollamaHealth };
      }
    }
    return health;
  }

  const ollamaHealth = await ollamaService.checkOllamaHealth();
  return {
    provider: "ollama",
    ...ollamaHealth,
  };
};

const generateChat = async (options) => {
  const provider = getActiveProvider();

  if (provider === "gemini") {
    try {
      return await geminiService.generateGeminiChat(options);
    } catch (geminiErr) {
      const configured = String(process.env.AI_PROVIDER || "auto").trim().toLowerCase();
      const canFallbackToOllama =
        configured === "auto" &&
        process.env.NODE_ENV !== "production" &&
        geminiErr.statusCode >= 500;

      if (canFallbackToOllama) {
        const ollamaHealth = await ollamaService.checkOllamaHealth();
        if (ollamaHealth.available) {
          const fallbackRes = await ollamaService.generateChat({
            ...options,
            model: resolveOllamaModel(options.model),
          });
          return { provider: "ollama", ...fallbackRes };
        }
      }
      throw geminiErr;
    }
  }

  const ollamaRes = await ollamaService.generateChat({
    ...options,
    model: resolveOllamaModel(options.model),
  });
  return { provider: "ollama", ...ollamaRes };
};

const generateJson = async ({
  system = "",
  prompt,
  model,
  temperature = 0.25,
  maxTokens = 1800,
}) => {
  const result = await generateChat({
    system,
    prompt,
    model,
    temperature,
    maxTokens,
    jsonMode: true,
  });

  try {
    const data = parseJsonFromLLM(result.content);
    return {
      ...result,
      data,
    };
  } catch {
    const repairResult = await generateChat({
      system:
        "You convert malformed text into a single valid JSON object. Output ONLY valid JSON.",
      prompt: `Fix this into valid JSON matching the intended structure without adding commentary:\n\n${result.content}`,
      model: result.model,
      temperature: 0.1,
      maxTokens,
      jsonMode: true,
    });
    const repairedData = parseJsonFromLLM(repairResult.content);
    return {
      ...repairResult,
      data: repairedData,
    };
  }
};

module.exports = {
  getActiveProvider,
  getDefaultModel,
  checkAiHealth,
  generateChat,
  generateJson,
};

const ollamaService = require("./ollamaService");
const groqService = require("./groqService");
const { parseJsonFromLLM } = require("../utils/jsonHelper");

const getActiveProvider = () => {
  const configured = String(process.env.AI_PROVIDER || "auto")
    .trim()
    .toLowerCase();

  if (configured === "groq") return "groq";
  if (configured === "ollama") return "ollama";
  return groqService.isGroqConfigured() ? "groq" : "ollama";
};

const getDefaultModel = () => {
  const provider = getActiveProvider();
  return provider === "groq"
    ? groqService.getDefaultGroqModel()
    : ollamaService.getDefaultModel();
};

const resolveOllamaModel = (requestedModel) => {
  const candidate = String(requestedModel || "").trim();
  if (!candidate || groqService.isGroqModelName(candidate)) {
    return ollamaService.getDefaultModel();
  }
  return candidate;
};

const checkAiHealth = async () => {
  const provider = getActiveProvider();

  if (provider === "groq") {
    const health = groqService.checkGroqHealth();
    if (health.available) return health;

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

  if (provider === "groq") {
    try {
      return await groqService.generateGroqChat(options);
    } catch (groqErr) {
      const configured = String(process.env.AI_PROVIDER || "auto").trim().toLowerCase();
      const canFallbackToOllama =
        configured === "auto" &&
        process.env.NODE_ENV !== "production" &&
        groqErr.statusCode >= 500;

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
      throw groqErr;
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

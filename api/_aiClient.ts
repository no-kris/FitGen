import type { ApiErrorCode } from "../src/types/api";

export interface AIProviderErrorOptions {
  status?: number;
  code?: ApiErrorCode | string;
}

export interface CallAIProviderOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface ChatCompletionMessage {
  content?: unknown;
}

interface ChatCompletionChoice {
  message?: ChatCompletionMessage | null;
}

interface ChatCompletionResponse {
  choices?: unknown;
}

export class AIProviderError extends Error {
  status: number;
  code: ApiErrorCode | string;

  constructor(
    message: string,
    { status = 502, code = "UPSTREAM_ERROR" }: AIProviderErrorOptions = {}
  ) {
    super(message);
    this.name = "AIProviderError";
    this.status = status;
    this.code = code;
  }
}

function getTrimmedEnv(key: string): string {
  const value = process.env[key];
  return typeof value === "string" ? value.trim() : "";
}

function getCandidateModels(primaryModel: string): string[] {
  const rawModels = [
    primaryModel,
    getTrimmedEnv("MODEL_FALLBACK_1"),
    getTrimmedEnv("MODEL_FALLBACK_2"),
  ];
  const models: string[] = [];
  for (const model of rawModels) {
    if (model && !models.includes(model)) {
      models.push(model);
    }
  }
  return models;
}

function getErrorName(err: unknown): string | null {
  if (
    err !== null &&
    typeof err === "object" &&
    "name" in err &&
    typeof (err as { name?: unknown }).name === "string"
  ) {
    return (err as { name: string }).name;
  }
  return null;
}

/**
 * Calls the configured AI model provider with timeout protection and optional
 * fallback model chain. Never logs API keys, upstream error bodies, or prompts.
 */
export async function callAIProvider(
  prompt: string,
  options: CallAIProviderOptions = {}
): Promise<string> {
  const { timeoutMs = 25000, fetchImpl = globalThis.fetch } = options;

  const apiKey = getTrimmedEnv("PROVIDER_API_KEY");
  const apiUrl = getTrimmedEnv("API_URL");
  const primaryModel = getTrimmedEnv("MODEL");

  if (!apiKey || !apiUrl || !primaryModel) {
    throw new AIProviderError(
      "Server configuration error: Missing AI provider configuration",
      { status: 500, code: "CONFIG_ERROR" }
    );
  }

  const candidateModels = getCandidateModels(primaryModel);
  let lastError: AIProviderError | null = null;

  for (const model of candidateModels) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      let response: Response;
      try {
        response = await fetchImpl(apiUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [{ role: "user", content: prompt }],
          }),
          signal: controller.signal,
        });
      } catch (err: unknown) {
        const errName = getErrorName(err);
        if (errName === "AbortError" || controller.signal.aborted) {
          console.warn(`AI provider request timed out for model "${model}"`);
          throw new AIProviderError("AI provider request timed out", {
            status: 504,
            code: "UPSTREAM_TIMEOUT",
          });
        }

        console.warn(
          `AI provider network error for model "${model}": ${errName || "Error"}`
        );
        lastError = new AIProviderError("AI provider request failed", {
          status: 502,
          code: "UPSTREAM_ERROR",
        });
        continue;
      }

      if (!response.ok) {
        console.warn(
          `AI provider returned HTTP ${response.status} for model "${model}"`
        );
        lastError = new AIProviderError("AI provider request failed", {
          status: 502,
          code: "UPSTREAM_ERROR",
        });
        continue;
      }

      let data: unknown;
      try {
        data = await response.json();
      } catch (err: unknown) {
        if (getErrorName(err) === "AbortError" || controller.signal.aborted) {
          console.warn(`AI provider response timed out for model "${model}"`);
          throw new AIProviderError("AI provider request timed out", {
            status: 504,
            code: "UPSTREAM_TIMEOUT",
          });
        }

        console.warn(`AI provider returned non-JSON body for model "${model}"`);
        lastError = new AIProviderError("Invalid response from AI provider", {
          status: 502,
          code: "UPSTREAM_INVALID_RESPONSE",
        });
        continue;
      }

      const choices =
        data !== null && typeof data === "object" && !Array.isArray(data)
          ? (data as ChatCompletionResponse).choices
          : undefined;
      const firstChoice =
        Array.isArray(choices) && choices.length > 0
          ? (choices[0] as ChatCompletionChoice | null | undefined)
          : undefined;

      if (!firstChoice || typeof firstChoice !== "object" || !firstChoice.message) {
        console.warn(
          `AI provider returned invalid envelope for model "${model}"`
        );
        lastError = new AIProviderError("Invalid response from AI provider", {
          status: 502,
          code: "UPSTREAM_INVALID_RESPONSE",
        });
        continue;
      }

      const content = firstChoice.message.content;
      return typeof content === "string" ? content : "";
    } finally {
      clearTimeout(timerId);
    }
  }

  throw (
    lastError ||
    new AIProviderError("AI provider request failed", {
      status: 502,
      code: "UPSTREAM_ERROR",
    })
  );
}

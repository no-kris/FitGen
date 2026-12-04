import { existsSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

interface AIProviderErrorInstance extends Error {
  status: number;
  code: string;
}

interface AIProviderErrorOptions {
  status?: number;
  code?: string;
}

interface CallAIProviderOptions {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

interface AIClientModule {
  AIProviderError: new (
    message: string,
    options?: AIProviderErrorOptions
  ) => AIProviderErrorInstance;
  callAIProvider: (prompt: string, options?: CallAIProviderOptions) => Promise<string>;
}

const AI_CLIENT_PATH = "../../api/_aiClient";
const ENV_KEYS = [
  "PROVIDER_API_KEY",
  "API_URL",
  "MODEL",
  "MODEL_FALLBACK_1",
  "MODEL_FALLBACK_2",
] as const;
const SECRET_API_KEY = "sk-super-secret-provider-key-98765";
const SECRET_PROMPT = "Private user injury history prompt-secret-42";
const RAW_UPSTREAM_SECRET = "raw-upstream-stacktrace-secret-xyz";

let aiClientMod: AIClientModule | null = null;

beforeAll(async () => {
  if (!existsSync(new URL("../../api/_aiClient.ts", import.meta.url))) {
    aiClientMod = null;
    return;
  }
  try {
    aiClientMod = (await import(AI_CLIENT_PATH)) as AIClientModule;
  } catch {
    aiClientMod = null;
  }
});

function getAiClient(): AIClientModule {
  expect(aiClientMod, "api/_aiClient.ts must exist").not.toBeNull();
  return aiClientMod as AIClientModule;
}

const jsonRes = (body: unknown, status = 200): Response =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("api/_aiClient", () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
    process.env.PROVIDER_API_KEY = SECRET_API_KEY;
    process.env.API_URL = "https://provider.test/v1/chat/completions";
    process.env.MODEL = "primary-model";
    delete process.env.MODEL_FALLBACK_1;
    delete process.env.MODEL_FALLBACK_2;
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) delete process.env[key];
      else process.env[key] = savedEnv[key];
    }
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("migrates api/_aiClient.js to .ts and constructs AIProviderError with defaults and overrides", () => {
    expect(existsSync(new URL("../../api/_aiClient.ts", import.meta.url))).toBe(true);
    expect(existsSync(new URL("../../api/_aiClient.js", import.meta.url))).toBe(false);
    const { AIProviderError } = getAiClient();

    const defaulted = new AIProviderError("Default upstream failure");
    expect(defaulted).toBeInstanceOf(Error);
    expect(defaulted).toBeInstanceOf(AIProviderError);
    expect(defaulted).toMatchObject({
      name: "AIProviderError",
      message: "Default upstream failure",
      status: 502,
      code: "UPSTREAM_ERROR",
    });

    const custom = new AIProviderError("Timed out", { status: 504, code: "UPSTREAM_TIMEOUT" });
    expect(custom).toMatchObject({
      name: "AIProviderError",
      message: "Timed out",
      status: 504,
      code: "UPSTREAM_TIMEOUT",
    });
  });

  it.each(["PROVIDER_API_KEY", "API_URL", "MODEL"] as const)(
    "throws 500 CONFIG_ERROR with 0 fetch calls when %s is missing or blank",
    async (envKey) => {
      const { callAIProvider } = getAiClient();
      process.env[envKey] = "   ";
      const fetchImpl = vi.fn();

      await expect(
        callAIProvider("build plan", { fetchImpl: fetchImpl as unknown as typeof fetch })
      ).rejects.toMatchObject({
        name: "AIProviderError",
        status: 500,
        code: "CONFIG_ERROR",
      });
      expect(fetchImpl).not.toHaveBeenCalled();
    }
  );

  it("returns string content on primary success and normalizes non-string content to empty string", async () => {
    const { callAIProvider } = getAiClient();
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(jsonRes({ choices: [{ message: { content: '{"ok":true}' } }] }))
      .mockResolvedValueOnce(jsonRes({ choices: [{ message: { content: null } }] }));

    const text = await callAIProvider("Hello prompt", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(text).toBe('{"ok":true}');

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("https://provider.test/v1/chat/completions");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({
      "Content-Type": "application/json",
      Authorization: `Bearer ${SECRET_API_KEY}`,
    });
    expect(JSON.parse(init.body)).toEqual({
      model: "primary-model",
      messages: [{ role: "user", content: "Hello prompt" }],
    });

    const empty = await callAIProvider("Hello prompt", {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(empty).toBe("");
  });

  it("deduplicates fallback chain and recovers across HTTP, network, non-JSON, and envelope failures", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { callAIProvider } = getAiClient();
    process.env.MODEL_FALLBACK_1 = "primary-model";
    process.env.MODEL_FALLBACK_2 = "fallback-2";

    const recoverFetch = vi
      .fn()
      .mockResolvedValueOnce(jsonRes({ error: "overloaded" }, 503))
      .mockResolvedValueOnce(jsonRes({ choices: [{ message: { content: "recovered" } }] }));

    await expect(
      callAIProvider("prompt", { fetchImpl: recoverFetch as unknown as typeof fetch })
    ).resolves.toBe("recovered");
    expect(recoverFetch.mock.calls.map((c) => JSON.parse(c[1].body).model)).toEqual([
      "primary-model",
      "fallback-2",
    ]);

    process.env.MODEL_FALLBACK_1 = "fallback-1";
    const exhaustFetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("socket hang up"))
      .mockResolvedValueOnce(jsonRes("not-json{", 200))
      .mockResolvedValueOnce(jsonRes({ choices: [] }, 200));

    await expect(
      callAIProvider("prompt", { fetchImpl: exhaustFetch as unknown as typeof fetch })
    ).rejects.toMatchObject({
      name: "AIProviderError",
      status: 502,
      code: "UPSTREAM_INVALID_RESPONSE",
    });
    expect(exhaustFetch.mock.calls.map((c) => JSON.parse(c[1].body).model)).toEqual([
      "primary-model",
      "fallback-1",
      "fallback-2",
    ]);
  });

  it("aborts with 504 UPSTREAM_TIMEOUT without trying fallbacks and clears timers", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.useFakeTimers();
    const { callAIProvider } = getAiClient();
    process.env.MODEL_FALLBACK_1 = "fallback-should-not-run";

    const hangFetch = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(Object.assign(new Error("Aborted"), { name: "AbortError" }));
          });
        })
    );

    const pending = callAIProvider("prompt", {
      timeoutMs: 250,
      fetchImpl: hangFetch as unknown as typeof fetch,
    });
    const assertion = expect(pending).rejects.toMatchObject({
      name: "AIProviderError",
      status: 504,
      code: "UPSTREAM_TIMEOUT",
    });
    await vi.advanceTimersByTimeAsync(250);
    await assertion;

    expect(hangFetch).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("never leaks API key, prompt text, or raw upstream bodies in errors or warnings", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { callAIProvider } = getAiClient();
    process.env.MODEL_FALLBACK_1 = "fallback-1";

    const fetchImpl = vi
      .fn()
      .mockRejectedValueOnce(new Error(`${SECRET_API_KEY} ${SECRET_PROMPT} ${RAW_UPSTREAM_SECRET}`))
      .mockResolvedValueOnce(
        jsonRes({ error: `${SECRET_API_KEY} ${RAW_UPSTREAM_SECRET}` }, 500)
      );

    let caughtMessage = "";
    try {
      await callAIProvider(SECRET_PROMPT, { fetchImpl: fetchImpl as unknown as typeof fetch });
    } catch (err) {
      caughtMessage = err instanceof Error ? err.message : String(err);
    }

    expect(caughtMessage).not.toBe("");
    const logged = warnSpy.mock.calls.flat().map(String).join(" ");
    for (const surface of [caughtMessage, logged]) {
      expect(surface).not.toContain(SECRET_API_KEY);
      expect(surface).not.toContain(SECRET_PROMPT);
      expect(surface).not.toContain(RAW_UPSTREAM_SECRET);
    }
  });
});

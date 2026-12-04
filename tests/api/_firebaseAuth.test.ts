import { existsSync } from "node:fs";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as utilsMod from "../../api/_utils";

type FirebaseAuthResult =
  | { valid: true; uid: string; email: string | null; signInProvider: string }
  | {
      valid: false;
      status: 401 | 403;
      code: "INVALID_TOKEN" | "ANONYMOUS_NOT_ALLOWED" | "USER_DISABLED";
      error: string;
    };

interface FirebaseAuthModule {
  decodeJwtPayload: (token: unknown) => Record<string, unknown> | null;
  verifyFirebaseToken: (token: unknown) => Promise<FirebaseAuthResult>;
}

const FIREBASE_AUTH_PATH = "../../api/_firebaseAuth";
let authMod: FirebaseAuthModule | null = null;

beforeAll(async () => {
  if (!existsSync(new URL("../../api/_firebaseAuth.ts", import.meta.url))) {
    authMod = null;
    return;
  }
  try {
    authMod = (await import(FIREBASE_AUTH_PATH)) as FirebaseAuthModule;
  } catch {
    authMod = null;
  }
});

function getAuth(): FirebaseAuthModule {
  expect(authMod, "api/_firebaseAuth.ts must exist").not.toBeNull();
  return authMod as FirebaseAuthModule;
}

const toBase64Url = (str: string): string =>
  Buffer.from(str, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

const makeJwt = (payload: Record<string, unknown>): string =>
  `${toBase64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${toBase64Url(JSON.stringify(payload))}.sig_test`;

const VALID_TOKEN = makeJwt({
  sub: "uid-123",
  email: "user@example.com",
  firebase: { sign_in_provider: "password" },
});
const INVALID_TOKEN_RES = {
  valid: false,
  status: 401,
  code: "INVALID_TOKEN",
  error: "Unauthorized: Invalid token",
};
const ANON_RES = {
  valid: false,
  status: 403,
  code: "ANONYMOUS_NOT_ALLOWED",
  error: "Forbidden: Anonymous accounts are not allowed",
};

describe("api/_firebaseAuth", () => {
  const originalApiKey = process.env.VITE_FIREBASE_API_KEY;
  const originalFetch = globalThis.fetch;
  let fetchMock: ReturnType<typeof vi.fn>;

  const mockLookup = (body: unknown, status = 200): void => {
    const raw = typeof body === "string" ? body : JSON.stringify(body);
    fetchMock.mockResolvedValueOnce(
      new Response(raw, { status, headers: { "Content-Type": "application/json" } })
    );
  };

  beforeEach(() => {
    process.env.VITE_FIREBASE_API_KEY = "test-firebase-key";
    fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    if (originalApiKey === undefined) delete process.env.VITE_FIREBASE_API_KEY;
    else process.env.VITE_FIREBASE_API_KEY = originalApiKey;
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("re-exports identical decodeJwtPayload and verifyFirebaseToken references from api/_utils", () => {
    const auth = getAuth();
    expect(utilsMod.decodeJwtPayload).toBe(auth.decodeJwtPayload);
    expect(utilsMod.verifyFirebaseToken).toBe(auth.verifyFirebaseToken);
  });

  it("decodeJwtPayload decodes UTF-8 unpadded base64url payloads and rejects malformed input", () => {
    const { decodeJwtPayload } = getAuth();
    const payload = {
      sub: "uid_special??>>",
      name: "José 🏋️‍♂️",
      note: ">>>???___---",
      firebase: { sign_in_provider: "google.com" },
    };
    const token = makeJwt(payload);
    expect(token.split(".")[1]).not.toContain("=");
    expect(decodeJwtPayload(token)).toEqual(payload);

    for (const bad of [
      null,
      undefined,
      123,
      "",
      "   ",
      "two.parts",
      "a.b.c.d",
      "eyJhbGciOiJSUzI1NiJ9..sig",
      " eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxIn0.sig",
      "eyJhbGciOiJSUzI1NiJ9.a.sig",
    ]) {
      expect(decodeJwtPayload(bad)).toBeNull();
    }

    for (const rawJson of ["not-json{", "null", "[1,2]", '"str"', "42", "true"]) {
      const nonObjectToken = `${toBase64Url('{"alg":"RS256"}')}.${toBase64Url(rawJson)}.sig`;
      expect(decodeJwtPayload(nonObjectToken)).toBeNull();
    }
  });

  it("verifyFirebaseToken fails fast before fetch on missing key, malformed token, anonymous, or missing provider", async () => {
    const { verifyFirebaseToken } = getAuth();

    delete process.env.VITE_FIREBASE_API_KEY;
    await expect(verifyFirebaseToken(VALID_TOKEN)).rejects.toThrow(
      "Server configuration error: Missing Firebase API key"
    );
    process.env.VITE_FIREBASE_API_KEY = "test-firebase-key";

    await expect(verifyFirebaseToken("not-a-jwt")).resolves.toEqual(INVALID_TOKEN_RES);
    await expect(
      verifyFirebaseToken(makeJwt({ sub: "anon-1", firebase: { sign_in_provider: " Anonymous " } }))
    ).resolves.toEqual(ANON_RES);
    await expect(verifyFirebaseToken(makeJwt({ sub: "uid-1", firebase: {} }))).resolves.toEqual(
      INVALID_TOKEN_RES
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("verifyFirebaseToken verifies password, OAuth (user_id), and email-only users via accounts:lookup", async () => {
    const { verifyFirebaseToken } = getAuth();

    mockLookup({
      users: [{ localId: "uid-123", email: "user@example.com", providerUserInfo: [{ providerId: "password" }] }],
    });
    await expect(verifyFirebaseToken(VALID_TOKEN)).resolves.toEqual({
      valid: true,
      uid: "uid-123",
      email: "user@example.com",
      signInProvider: "password",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=test-firebase-key",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: VALID_TOKEN }),
      }
    );

    const oauthToken = makeJwt({ user_id: "uid-oauth", firebase: { sign_in_provider: "google.com" } });
    mockLookup({ users: [{ localId: "uid-oauth", providerUserInfo: [{ providerId: "google.com" }] }] });
    await expect(verifyFirebaseToken(oauthToken)).resolves.toEqual({
      valid: true,
      uid: "uid-oauth",
      email: null,
      signInProvider: "google.com",
    });

    mockLookup({ users: [{ localId: "uid-123", email: "user@example.com", providerUserInfo: [] }] });
    await expect(verifyFirebaseToken(VALID_TOKEN)).resolves.toEqual({
      valid: true,
      uid: "uid-123",
      email: "user@example.com",
      signInProvider: "password",
    });
  });

  it.each<{ label: string; body: unknown; status: number }>([
    { label: "400 error", body: { error: { message: "INVALID_ID_TOKEN" } }, status: 400 },
    { label: "empty users", body: { users: [] }, status: 200 },
    { label: "invalid JSON", body: "not-json{", status: 200 },
    { label: "missing localId", body: { users: [{ providerUserInfo: [{ providerId: "password" }] }] }, status: 200 },
    { label: "mismatched localId", body: { users: [{ localId: "uid-other", providerUserInfo: [{ providerId: "password" }] }] }, status: 200 },
  ])("returns 401 INVALID_TOKEN when accounts:lookup returns $label", async ({ body, status }) => {
    const { verifyFirebaseToken } = getAuth();
    mockLookup(body, status);
    await expect(verifyFirebaseToken(VALID_TOKEN)).resolves.toEqual(INVALID_TOKEN_RES);
  });

  it("throws on 5xx and returns 403 for disabled or provider-less/anonymous lookup records", async () => {
    const { verifyFirebaseToken } = getAuth();

    for (const status of [500, 503]) {
      mockLookup("upstream error", status);
      await expect(verifyFirebaseToken(VALID_TOKEN)).rejects.toThrow(
        "Auth verification service unavailable"
      );
    }

    mockLookup({
      users: [{ localId: "uid-123", disabled: true, providerUserInfo: [{ providerId: "password" }] }],
    });
    await expect(verifyFirebaseToken(VALID_TOKEN)).resolves.toEqual({
      valid: false,
      status: 403,
      code: "USER_DISABLED",
      error: "Forbidden: Account is disabled",
    });

    for (const userRecord of [
      { localId: "uid-123", providerUserInfo: [] },
      { localId: "uid-123", providerUserInfo: [{ providerId: "anonymous" }] },
    ]) {
      mockLookup({ users: [userRecord] });
      await expect(verifyFirebaseToken(VALID_TOKEN)).resolves.toEqual(ANON_RES);
    }
  });
});

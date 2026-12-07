import { existsSync } from "node:fs";
import { describe, it, expect, vi, beforeEach } from "vitest";

interface MockAuthUser {
  getIdToken: () => Promise<string>;
}

const mockAuth = vi.hoisted((): { currentUser: MockAuthUser | null } => ({
  currentUser: null,
}));

vi.mock("../services/firebase/firebaseHelper", () => ({
  auth: mockAuth,
}));

import getUserToken from "./getUserToken";

describe("getUserToken", () => {
  beforeEach(() => {
    mockAuth.currentUser = null;
  });

  it("migrates module from .js to .ts", () => {
    expect(existsSync(new URL("./getUserToken.ts", import.meta.url))).toBe(true);
    expect(existsSync(new URL("./getUserToken.js", import.meta.url))).toBe(false);
  });

  it("returns the Firebase ID token when currentUser is signed in", async () => {
    const getIdToken = vi.fn(async () => "firebase-id-token-123");
    mockAuth.currentUser = { getIdToken };

    const token: string = await getUserToken();

    expect(token).toBe("firebase-id-token-123");
    expect(getIdToken).toHaveBeenCalledTimes(1);
  });

  it("rejects with the unauthorized error message when currentUser is null", async () => {
    mockAuth.currentUser = null;

    await expect(getUserToken()).rejects.toThrow(
      "You are not authorized. You must have an account to perform this task."
    );
  });

  it("propagates errors rejected by currentUser.getIdToken()", async () => {
    const getIdToken = vi.fn(async (): Promise<string> => {
      throw new Error("auth/network-request-failed");
    });
    mockAuth.currentUser = { getIdToken };

    await expect(getUserToken()).rejects.toThrow("auth/network-request-failed");
  });
});

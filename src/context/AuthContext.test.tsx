// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactNode } from "react";
import type { User } from "firebase/auth";
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, cleanup } from "@testing-library/react";
import {
  AuthContext,
  useAuthContext,
  type AuthContextValue,
} from "./AuthContext";

describe("AuthContext", () => {
  afterEach(() => {
    cleanup();
  });

  it("exists as a TypeScript module (.ts) with legacy .js removed", () => {
    const contextDir = dirname(fileURLToPath(import.meta.url));
    expect(existsSync(resolve(contextDir, "AuthContext.ts"))).toBe(true);
    expect(existsSync(resolve(contextDir, "AuthContext.js"))).toBe(false);
  });

  it("throws an explicit guard error when useAuthContext is called outside AuthContext.Provider", () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      expect(() => renderHook(() => useAuthContext())).toThrow(
        "useAuthContext must be used within an AuthContext.Provider"
      );
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("throws an explicit guard error when AuthContext.Provider value is null", () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider value={null}>{children}</AuthContext.Provider>
    );

    try {
      expect(() => renderHook(() => useAuthContext(), { wrapper })).toThrow(
        "useAuthContext must be used within an AuthContext.Provider"
      );
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("returns the provided typed AuthContextValue inside AuthContext.Provider", () => {
    const mockUser = {
      uid: "user-1",
      email: "athlete@example.com",
    } as User;

    const authValue: AuthContextValue = {
      user: mockUser,
      setUser: vi.fn(),
      showAuth: false,
      setShowAuth: vi.fn(),
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
    );

    const { result } = renderHook(() => useAuthContext(), { wrapper });

    expect(result.current).toBe(authValue);
    expect(Object.keys(result.current).sort()).toEqual([
      "setShowAuth",
      "setUser",
      "showAuth",
      "user",
    ]);
  });
});

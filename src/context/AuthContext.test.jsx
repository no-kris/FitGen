// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, cleanup } from "@testing-library/react";
import { AuthContext, useAuthContext } from "./AuthContext";

describe("AuthContext", () => {
  afterEach(() => {
    cleanup();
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

    const wrapper = ({ children }) => (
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

  it("returns the provided auth context value inside AuthContext.Provider", () => {
    const authValue = {
      user: { uid: "user-1", email: "athlete@example.com" },
      setUser: vi.fn(),
      showAuth: false,
      setShowAuth: vi.fn(),
    };

    const wrapper = ({ children }) => (
      <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
    );

    const { result } = renderHook(() => useAuthContext(), { wrapper });

    expect(result.current).toBe(authValue);
  });
});

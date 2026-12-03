// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactNode } from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { renderHook, cleanup } from "@testing-library/react";
import {
  ToastContext,
  useToastContext,
  TOAST_VARIANTS,
  DEFAULT_TOAST_DURATION,
  MAX_VISIBLE_TOASTS,
  type ToastContextValue,
} from "./ToastContext";

describe("ToastContext", () => {
  afterEach(() => {
    cleanup();
  });

  it("exists as a TypeScript module (.ts) with legacy .js removed", () => {
    const contextDir = dirname(fileURLToPath(import.meta.url));
    expect(existsSync(resolve(contextDir, "ToastContext.ts"))).toBe(true);
    expect(existsSync(resolve(contextDir, "ToastContext.js"))).toBe(false);
  });

  it("exports frozen TOAST_VARIANTS and canonical duration/visibility constants", () => {
    expect(Object.isFrozen(TOAST_VARIANTS)).toBe(true);
    expect(TOAST_VARIANTS).toEqual({
      INFO: "info",
      SUCCESS: "success",
      ERROR: "error",
    });
    expect(DEFAULT_TOAST_DURATION).toBe(4000);
    expect(MAX_VISIBLE_TOASTS).toBe(3);
  });

  it("throws an explicit guard error outside ToastContext.Provider and when value is null", () => {
    const consoleErrorSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    const nullWrapper = ({ children }: { children: ReactNode }) => (
      <ToastContext.Provider value={null}>{children}</ToastContext.Provider>
    );

    try {
      expect(() => renderHook(() => useToastContext())).toThrow(
        "useToastContext must be used within a ToastContext.Provider"
      );
      expect(() =>
        renderHook(() => useToastContext(), { wrapper: nullWrapper })
      ).toThrow("useToastContext must be used within a ToastContext.Provider");
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it("returns the provided typed ToastContextValue inside ToastContext.Provider", () => {
    const toastValue: ToastContextValue = {
      showToast: vi.fn(() => "toast-1"),
      dismissToast: vi.fn(),
      clearToasts: vi.fn(),
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <ToastContext.Provider value={toastValue}>
        {children}
      </ToastContext.Provider>
    );

    const { result } = renderHook(() => useToastContext(), { wrapper });

    expect(result.current).toBe(toastValue);
    expect(Object.keys(result.current).sort()).toEqual([
      "clearToasts",
      "dismissToast",
      "showToast",
    ]);
  });
});

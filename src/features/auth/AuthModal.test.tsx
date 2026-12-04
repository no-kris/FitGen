// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  act,
  cleanup,
} from "@testing-library/react";
import ToastProvider from "../../components/ui/ToastProvider";

const authServiceMock = vi.hoisted(() => ({
  signUp: vi.fn(),
  signIn: vi.fn(),
  resetPassword: vi.fn(),
  logout: vi.fn(),
  reauthenticate: vi.fn(),
  deleteAccount: vi.fn(),
  subscribeToAuthChanges: vi.fn(),
}));

vi.mock("../../services/firebase/authServices", () => ({
  authService: authServiceMock,
}));

import AuthModal from "./AuthModal";

function createDeferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function renderAuthModal(onClose = vi.fn()) {
  const utils = render(
    <ToastProvider>
      <AuthModal onClose={onClose} />
    </ToastProvider>
  );
  return { ...utils, onClose };
}

describe("AuthModal", () => {
  let originalAlert: typeof window.alert;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    originalAlert = window.alert;
    window.alert = vi.fn();
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    window.alert = originalAlert;
    consoleErrorSpy.mockRestore();
    cleanup();
  });

  it("switches between login, signup, and reset modes, toggles password visibility, and clears stale errors", () => {
    renderAuthModal();

    const submitBtn = screen.getByRole("button", { name: "AUTHENTICATE" });
    expect(submitBtn.getAttribute("type")).toBe("button");

    // Trigger stale validation error before switching modes
    fireEvent.click(submitBtn);
    expect(screen.getByRole("alert").textContent).toContain("CREDENTIALS REQUIRED");

    fireEvent.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "REGISTER IDENTITY" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "ALREADY HAVE AN ACCOUNT?" }));
    fireEvent.click(screen.getByRole("button", { name: "FORGOT PASS?" }));
    expect(screen.queryByLabelText("PASSWORD")).toBeNull();
    expect(screen.getByRole("button", { name: "SEND RESET LINK" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "BACK TO LOGIN" }));
    const passwordInput = screen.getByLabelText<HTMLInputElement>("PASSWORD");
    expect(passwordInput.type).toBe("password");

    const showBtn = screen.getByRole("button", { name: "Show password" });
    expect(showBtn.getAttribute("type")).toBe("button");
    fireEvent.click(showBtn);
    expect(passwordInput.type).toBe("text");

    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(passwordInput.type).toBe("password");
  });

  it("validates required email/credentials with role=alert without calling authService", () => {
    renderAuthModal();

    fireEvent.click(screen.getByRole("button", { name: "AUTHENTICATE" }));
    expect(screen.getByRole("alert").textContent).toContain("CREDENTIALS REQUIRED");
    expect(authServiceMock.signIn).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "FORGOT PASS?" }));
    fireEvent.click(screen.getByRole("button", { name: "SEND RESET LINK" }));
    expect(screen.getByRole("alert").textContent).toContain("EMAIL REQUIRED");
    expect(authServiceMock.resetPassword).not.toHaveBeenCalled();
  });

  it("shows distinct role=status while authenticating, guards double-submit, and renders role=alert on error", async () => {
    const deferred = createDeferred<void>();
    authServiceMock.signIn.mockReturnValueOnce(deferred.promise);
    const { onClose } = renderAuthModal();

    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "athlete@example.com" },
    });
    fireEvent.change(screen.getByLabelText("PASSWORD"), {
      target: { value: "secret123" },
    });

    const submitBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "AUTHENTICATE",
    });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("AUTHENTICATING...");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByLabelText<HTMLInputElement>("EMAIL").disabled).toBe(true);
    expect(screen.getByLabelText<HTMLInputElement>("PASSWORD").disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Show password" }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "CREATE ACCOUNT" }).disabled).toBe(true);
    expect(authServiceMock.signIn).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.reject(new Error("Invalid credentials"));
      await Promise.resolve();
    });

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Failed to login. Try again or create an account.");
    expect(screen.queryByRole("status")).toBeNull();
    expect(submitBtn.disabled).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
  });

  it("shows distinct role=status while sending reset link, blocks double-submit, and closes on completion", async () => {
    const deferred = createDeferred<void>();
    authServiceMock.resetPassword.mockReturnValueOnce(deferred.promise);
    const { onClose } = renderAuthModal();

    fireEvent.click(screen.getByRole("button", { name: "FORGOT PASS?" }));
    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "reset@example.com" },
    });

    const submitBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "SEND RESET LINK",
    });
    fireEvent.click(submitBtn);
    fireEvent.click(submitBtn);

    expect(screen.getByRole("status").textContent).toContain("SENDING RESET LINK...");
    expect(submitBtn.disabled).toBe(true);
    expect(submitBtn.getAttribute("aria-busy")).toBe("true");
    expect(authServiceMock.resetPassword).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.resolve();
      await deferred.promise;
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows REGISTERING... pending status, success Toast on signup, closes via onClose, and surfaces signup errors in role=alert", async () => {
    const deferred = createDeferred<void>();
    authServiceMock.signUp.mockReturnValueOnce(deferred.promise);
    const { onClose } = renderAuthModal();

    fireEvent.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));
    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "new@example.com" },
    });
    fireEvent.change(screen.getByLabelText("PASSWORD"), {
      target: { value: "strong-pass-123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "REGISTER IDENTITY" }));

    expect(screen.getByRole("status").textContent).toContain("REGISTERING...");

    await act(async () => {
      deferred.resolve();
      await deferred.promise;
    });

    const toast = await screen.findByRole("status");
    expect(toast.textContent).toContain("Account successfully created!");
    expect(toast.textContent).not.toContain("Welcome email sent.");
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(window.alert).not.toHaveBeenCalled();

    cleanup();
    authServiceMock.signUp.mockRejectedValueOnce(new Error("Signup error"));
    const { onClose: failClose } = renderAuthModal();

    fireEvent.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));
    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "fail@example.com" },
    });
    fireEvent.change(screen.getByLabelText("PASSWORD"), {
      target: { value: "bad-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: "REGISTER IDENTITY" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Failed to Sign up. Try again.");
    expect(screen.queryByRole("status")).toBeNull();
    expect(failClose).not.toHaveBeenCalled();
    expect(window.alert).not.toHaveBeenCalled();
  });
});

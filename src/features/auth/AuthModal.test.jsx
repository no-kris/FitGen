// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";

const authServiceMock = vi.hoisted(() => ({
  signUp: vi.fn(),
  signIn: vi.fn(),
  resetPassword: vi.fn(),
  logout: vi.fn(),
  reauthenticate: vi.fn(),
  deleteAccount: vi.fn(),
  subscribeToAuthChanges: vi.fn(),
}));

const emailServiceMock = vi.hoisted(() => vi.fn());

vi.mock("../../services/firebase/authServices", () => ({
  authService: authServiceMock,
}));

vi.mock("../../services/api/emailService", () => ({
  default: emailServiceMock,
}));

import AuthModal from "./AuthModal";

const TOAST_PROVIDER_PATH = "../../components/ui/ToastProvider.jsx";

async function renderAuthModal(props = {}) {
  let ToastProvider = null;
  try {
    const mod = await import(TOAST_PROVIDER_PATH);
    ToastProvider = mod.default ?? null;
  } catch {
    ToastProvider = null;
  }
  expect(ToastProvider).not.toBeNull();

  const onClose = props.onClose ?? vi.fn();
  const utils = render(
    <ToastProvider>
      <AuthModal onClose={onClose} {...props} />
    </ToastProvider>
  );
  return { ...utils, onClose };
}

describe("AuthModal mode switching", () => {
  let originalAlert;
  let consoleErrorSpy;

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

  it('mounts in "login" mode with email/password inputs, AUTHENTICATE submit, and type="button" mode switches', async () => {
    await renderAuthModal();

    expect(screen.getByLabelText("EMAIL")).toBeTruthy();
    expect(screen.getByLabelText("PASSWORD")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "AUTHENTICATE" })
    ).toBeTruthy();

    const createAccountBtn = screen.getByRole("button", {
      name: "CREATE ACCOUNT",
    });
    const forgotPassBtn = screen.getByRole("button", {
      name: "FORGOT PASS?",
    });
    expect(createAccountBtn.getAttribute("type")).toBe("button");
    expect(forgotPassBtn.getAttribute("type")).toBe("button");
  });

  it('transitions from "login" to "signup" and back to "login" via AuthModeSwitch', async () => {
    await renderAuthModal();

    fireEvent.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));

    expect(screen.getByLabelText("EMAIL")).toBeTruthy();
    expect(screen.getByLabelText("PASSWORD")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "REGISTER IDENTITY" })
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "CREATE ACCOUNT" })).toBeNull();
    expect(screen.queryByRole("button", { name: "FORGOT PASS?" })).toBeNull();

    const backToLoginBtn = screen.getByRole("button", {
      name: "ALREADY HAVE AN ACCOUNT?",
    });
    expect(backToLoginBtn.getAttribute("type")).toBe("button");

    fireEvent.click(backToLoginBtn);

    expect(
      screen.getByRole("button", { name: "AUTHENTICATE" })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "CREATE ACCOUNT" })
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "FORGOT PASS?" })).toBeTruthy();
  });

  it('transitions from "login" to "reset" (hiding PASSWORD) and back to "login" (restoring PASSWORD)', async () => {
    await renderAuthModal();

    fireEvent.click(screen.getByRole("button", { name: "FORGOT PASS?" }));

    expect(screen.getByLabelText("EMAIL")).toBeTruthy();
    expect(screen.queryByLabelText("PASSWORD")).toBeNull();
    expect(
      screen.getByRole("button", { name: "SEND RESET LINK" })
    ).toBeTruthy();

    const backToLoginBtn = screen.getByRole("button", {
      name: "BACK TO LOGIN",
    });
    expect(backToLoginBtn.getAttribute("type")).toBe("button");

    fireEvent.click(backToLoginBtn);

    expect(screen.getByLabelText("PASSWORD")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "AUTHENTICATE" })
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "CREATE ACCOUNT" })
    ).toBeTruthy();
  });

  it("shows a success status toast on signup completion, closes via onClose, and makes zero window.alert calls", async () => {
    authServiceMock.signUp.mockResolvedValueOnce(undefined);
    const { onClose } = await renderAuthModal();

    fireEvent.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));
    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "athlete@example.com" },
    });
    fireEvent.change(screen.getByLabelText("PASSWORD"), {
      target: { value: "strong-pass-123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "REGISTER IDENTITY" }));

    const toast = await screen.findByRole("status");
    expect(toast.textContent).toContain(
      "Account successfully created! Welcome email sent."
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(emailServiceMock).toHaveBeenCalledWith("athlete@example.com");
    expect(window.alert).not.toHaveBeenCalled();
  });

  it("shows inline signup error without rendering a success toast or calling onClose when signup fails", async () => {
    authServiceMock.signUp.mockRejectedValueOnce(new Error("Signup error"));
    const { onClose } = await renderAuthModal();

    fireEvent.click(screen.getByRole("button", { name: "CREATE ACCOUNT" }));
    fireEvent.change(screen.getByLabelText("EMAIL"), {
      target: { value: "fail@example.com" },
    });
    fireEvent.change(screen.getByLabelText("PASSWORD"), {
      target: { value: "bad-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: "REGISTER IDENTITY" }));

    await waitFor(() => {
      expect(screen.getByText("Failed to Sign up. Try again.")).toBeTruthy();
    });
    expect(screen.queryByRole("status")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    expect(window.alert).not.toHaveBeenCalled();
  });

  it("renders password visibility toggle with type=button and dynamic Show/Hide password accessible name", async () => {
    await renderAuthModal();

    const passwordInput = screen.getByLabelText("PASSWORD");
    expect(passwordInput.getAttribute("type")).toBe("password");

    const showBtn = screen.getByRole("button", { name: "Show password" });
    expect(showBtn.getAttribute("type")).toBe("button");

    fireEvent.click(showBtn);
    expect(passwordInput.getAttribute("type")).toBe("text");

    const hideBtn = screen.getByRole("button", { name: "Hide password" });
    expect(hideBtn.getAttribute("type")).toBe("button");

    fireEvent.click(hideBtn);
    expect(passwordInput.getAttribute("type")).toBe("password");
  });
});

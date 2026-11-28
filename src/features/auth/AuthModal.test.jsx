// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";

vi.mock("../../services/firebase/authServices", () => ({
  authService: {
    signUp: vi.fn(),
    signIn: vi.fn(),
    resetPassword: vi.fn(),
    logout: vi.fn(),
    reauthenticate: vi.fn(),
    deleteAccount: vi.fn(),
    subscribeToAuthChanges: vi.fn(),
  },
}));

vi.mock("../../services/api/emailService", () => ({
  default: vi.fn(),
}));

import AuthModal from "./AuthModal";

describe("AuthModal mode switching", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('mounts in "login" mode with email/password inputs, AUTHENTICATE submit, and type="button" mode switches', () => {
    render(<AuthModal onClose={vi.fn()} />);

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

  it('transitions from "login" to "signup" and back to "login" via AuthModeSwitch', () => {
    render(<AuthModal onClose={vi.fn()} />);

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

  it('transitions from "login" to "reset" (hiding PASSWORD) and back to "login" (restoring PASSWORD)', () => {
    render(<AuthModal onClose={vi.fn()} />);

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
});

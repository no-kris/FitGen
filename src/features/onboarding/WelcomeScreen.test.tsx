// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AuthContext, type AuthContextValue } from "../../context/AuthContext";
import WelcomeScreen from "./WelcomeScreen";

function makeAuthValue(
  overrides: Partial<AuthContextValue> = {}
): AuthContextValue {
  return {
    user: null,
    setUser: vi.fn(),
    showAuth: false,
    setShowAuth: vi.fn(),
    ...overrides,
  };
}

describe("WelcomeScreen", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders decorative icon, heading, and single type=button Initialize Account button", () => {
    const { container } = render(
      <AuthContext.Provider value={makeAuthValue()}>
        <WelcomeScreen />
      </AuthContext.Provider>
    );

    expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();

    const buttons = screen.getAllByRole<HTMLButtonElement>("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent).toBe("Initialize Account");
    expect(buttons[0].getAttribute("type")).toBe("button");
  });

  it("opens the auth modal when Initialize Account is clicked", () => {
    const setShowAuth = vi.fn();

    render(
      <AuthContext.Provider value={makeAuthValue({ setShowAuth })}>
        <WelcomeScreen />
      </AuthContext.Provider>
    );

    fireEvent.click(screen.getByRole("button", { name: "Initialize Account" }));

    expect(setShowAuth).toHaveBeenCalledTimes(1);
    expect(setShowAuth).toHaveBeenCalledWith(true);
  });
});

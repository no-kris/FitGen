// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import AuthModeSwitch, { type AuthMode } from "./AuthModeSwitch";

describe("AuthModeSwitch", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('renders CREATE ACCOUNT and FORGOT PASS? buttons in "login" mode', () => {
    const onModeChange = vi.fn();
    render(<AuthModeSwitch mode="login" onModeChange={onModeChange} />);

    expect(screen.getAllByRole("button")).toHaveLength(2);

    const createBtn = screen.getByRole("button", { name: "CREATE ACCOUNT" });
    const forgotBtn = screen.getByRole("button", { name: "FORGOT PASS?" });
    expect(createBtn.getAttribute("type")).toBe("button");
    expect(forgotBtn.getAttribute("type")).toBe("button");

    fireEvent.click(createBtn);
    fireEvent.click(forgotBtn);
    expect(onModeChange).toHaveBeenNthCalledWith(1, "signup");
    expect(onModeChange).toHaveBeenNthCalledWith(2, "reset");
  });

  it.each<{ mode: AuthMode; label: string }>([
    { mode: "signup", label: "ALREADY HAVE AN ACCOUNT?" },
    { mode: "reset", label: "BACK TO LOGIN" },
  ])('renders $label in "$mode" mode and switches to "login"', ({ mode, label }) => {
    const onModeChange = vi.fn();
    render(<AuthModeSwitch mode={mode} onModeChange={onModeChange} />);

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0].textContent).toBe(label);
    expect(buttons[0].getAttribute("type")).toBe("button");

    fireEvent.click(buttons[0]);
    expect(onModeChange).toHaveBeenCalledWith("login");
  });

  it("disables mode-switch buttons when disabled is true", () => {
    const onModeChange = vi.fn();
    render(<AuthModeSwitch mode="login" onModeChange={onModeChange} disabled />);

    const buttons = screen.getAllByRole<HTMLButtonElement>("button");
    expect(buttons).toHaveLength(2);
    for (const btn of buttons) {
      expect(btn.disabled).toBe(true);
      fireEvent.click(btn);
    }
    expect(onModeChange).not.toHaveBeenCalled();
  });

  it.each(["unknown", "", null, undefined])(
    "returns null for unrecognized runtime mode %j",
    (invalidMode) => {
      const { container } = render(
        <AuthModeSwitch
          mode={invalidMode as unknown as AuthMode}
          onModeChange={vi.fn()}
        />
      );

      expect(screen.queryAllByRole("button")).toHaveLength(0);
      expect(container.firstChild).toBeNull();
    }
  );
});

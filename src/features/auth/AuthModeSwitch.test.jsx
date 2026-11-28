// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import AuthModeSwitch from "./AuthModeSwitch";

describe("AuthModeSwitch", () => {
  afterEach(() => {
    cleanup();
  });

  it('renders CREATE ACCOUNT and FORGOT PASS? buttons in "login" mode and invokes onModeChange', () => {
    const onModeChange = vi.fn();
    render(<AuthModeSwitch mode="login" onModeChange={onModeChange} />);

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(2);

    const createAccountBtn = screen.getByRole("button", {
      name: "CREATE ACCOUNT",
    });
    const forgotPassBtn = screen.getByRole("button", {
      name: "FORGOT PASS?",
    });

    expect(createAccountBtn.getAttribute("type")).toBe("button");
    expect(forgotPassBtn.getAttribute("type")).toBe("button");

    fireEvent.click(createAccountBtn);
    expect(onModeChange).toHaveBeenNthCalledWith(1, "signup");

    fireEvent.click(forgotPassBtn);
    expect(onModeChange).toHaveBeenNthCalledWith(2, "reset");
    expect(onModeChange).toHaveBeenCalledTimes(2);
  });

  it('renders ALREADY HAVE AN ACCOUNT? button in "signup" mode and switches to "login"', () => {
    const onModeChange = vi.fn();
    render(<AuthModeSwitch mode="signup" onModeChange={onModeChange} />);

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);

    const switchBtn = screen.getByRole("button", {
      name: "ALREADY HAVE AN ACCOUNT?",
    });
    expect(switchBtn.getAttribute("type")).toBe("button");

    fireEvent.click(switchBtn);
    expect(onModeChange).toHaveBeenCalledTimes(1);
    expect(onModeChange).toHaveBeenCalledWith("login");
  });

  it('renders BACK TO LOGIN button in "reset" mode and switches to "login"', () => {
    const onModeChange = vi.fn();
    render(<AuthModeSwitch mode="reset" onModeChange={onModeChange} />);

    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);

    const switchBtn = screen.getByRole("button", {
      name: "BACK TO LOGIN",
    });
    expect(switchBtn.getAttribute("type")).toBe("button");

    fireEvent.click(switchBtn);
    expect(onModeChange).toHaveBeenCalledTimes(1);
    expect(onModeChange).toHaveBeenCalledWith("login");
  });

  it.each(["unknown", "", null, undefined])(
    "renders null (0 buttons) for unrecognized mode %j",
    (invalidMode) => {
      const onModeChange = vi.fn();
      const { container } = render(
        <AuthModeSwitch mode={invalidMode} onModeChange={onModeChange} />
      );

      expect(screen.queryAllByRole("button")).toHaveLength(0);
      expect(container.firstChild).toBeNull();
    }
  );
});

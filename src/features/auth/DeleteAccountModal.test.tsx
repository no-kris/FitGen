// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  cleanup,
} from "@testing-library/react";
import DeleteAccountModal from "./DeleteAccountModal";

function createDeferred<T = unknown>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("DeleteAccountModal", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(cleanup);

  it("renders accessible dialog, Confirm Password toggle, and disables Confirm Delete when empty", () => {
    render(
      <DeleteAccountModal
        isOpen
        onClose={vi.fn()}
        onConfirmDelete={vi.fn()}
      />
    );

    expect(
      screen.getByRole("dialog", { name: "Delete Account?" })
    ).toBeTruthy();

    const passwordInput = screen.getByLabelText<HTMLInputElement>("Confirm Password");
    expect(passwordInput.type).toBe("password");

    const confirmBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: "Confirm Delete",
    });
    expect(confirmBtn.disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(passwordInput.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
    expect(passwordInput.type).toBe("password");

    fireEvent.change(passwordInput, { target: { value: "my-password" } });
    expect(confirmBtn.disabled).toBe(false);
  });

  it("disables controls with Deleting... and aria-busy, blocks close/double-submit, and closes on success", async () => {
    const deferred = createDeferred<{ deleted: boolean }>();
    const onConfirmDelete = vi.fn(() => deferred.promise);
    const onClose = vi.fn();

    render(
      <DeleteAccountModal
        isOpen
        onClose={onClose}
        onConfirmDelete={onConfirmDelete}
      />
    );

    const passwordInput = screen.getByLabelText<HTMLInputElement>("Confirm Password");
    fireEvent.change(passwordInput, { target: { value: "secret123" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));

    expect(onConfirmDelete).toHaveBeenCalledTimes(1);
    expect(onConfirmDelete).toHaveBeenCalledWith("secret123");

    const deletingBtn = screen.getByRole<HTMLButtonElement>("button", {
      name: /deleting/i,
    });
    expect(deletingBtn.disabled).toBe(true);
    expect(deletingBtn.getAttribute("aria-busy")).toBe("true");
    expect(passwordInput.disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Show password" }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled).toBe(true);

    fireEvent.click(deletingBtn);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Close modal" }));
    const dialog = screen.getByRole("dialog", { name: "Delete Account?" });
    if (dialog.parentElement) {
      fireEvent.click(dialog.parentElement);
    }

    expect(onConfirmDelete).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      deferred.resolve({ deleted: true });
      await deferred.promise;
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows role=alert with aria-invalid and Retry on failure, and succeeds on retry", async () => {
    const onConfirmDelete = vi
      .fn()
      .mockRejectedValueOnce(new Error("Incorrect password. Please try again."))
      .mockResolvedValueOnce({ deleted: true });
    const onClose = vi.fn();

    render(
      <DeleteAccountModal
        isOpen
        onClose={onClose}
        onConfirmDelete={onConfirmDelete}
      />
    );

    const passwordInput = screen.getByLabelText<HTMLInputElement>("Confirm Password");
    fireEvent.change(passwordInput, { target: { value: "wrong-pass" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Incorrect password. Please try again.");
    expect(onClose).not.toHaveBeenCalled();
    expect(passwordInput.disabled).toBe(false);
    expect(passwordInput.getAttribute("aria-invalid")).toBe("true");

    const retryBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Retry" });
    expect(retryBtn.disabled).toBe(false);
    fireEvent.click(retryBtn);

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(onConfirmDelete).toHaveBeenCalledTimes(2);
    expect(onConfirmDelete).toHaveBeenLastCalledWith("wrong-pass");
  });

  it.each([
    ["empty error message", new Error("")],
    ["whitespace error message", new Error("   ")],
  ])("uses fallback message via getErrorMessage for %s", async (_label, err) => {
    const onConfirmDelete = vi.fn().mockRejectedValueOnce(err);
    render(
      <DeleteAccountModal
        isOpen
        onClose={vi.fn()}
        onConfirmDelete={onConfirmDelete}
      />
    );

    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "pass123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Failed to delete account. Please try again.");
  });

  it("resets password and stale error when closed and reopened", async () => {
    const onConfirmDelete = vi
      .fn()
      .mockRejectedValueOnce(new Error("Incorrect password. Please try again."));
    const onClose = vi.fn();

    const { rerender } = render(
      <DeleteAccountModal
        isOpen
        onClose={onClose}
        onConfirmDelete={onConfirmDelete}
      />
    );

    fireEvent.change(screen.getByLabelText("Confirm Password"), {
      target: { value: "stale-pass" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));
    await screen.findByRole("alert");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <DeleteAccountModal
        isOpen={false}
        onClose={onClose}
        onConfirmDelete={onConfirmDelete}
      />
    );
    rerender(
      <DeleteAccountModal
        isOpen
        onClose={onClose}
        onConfirmDelete={onConfirmDelete}
      />
    );

    const reopenedInput = screen.getByLabelText<HTMLInputElement>("Confirm Password");
    expect(reopenedInput.value).toBe("");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Confirm Delete" }).disabled
    ).toBe(true);
  });
});

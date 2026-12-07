// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act, cleanup } from "@testing-library/react";
import ResetProgramModal from "./ResetProgramModal";

function createDeferred<T = void>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("ResetProgramModal", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders nothing when closed and renders dialog, history-preservation copy, and type=button actions when open", () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <ResetProgramModal isOpen={false} onClose={onClose} onConfirmReset={vi.fn()} />
    );
    expect(screen.queryByRole("dialog")).toBeNull();

    rerender(<ResetProgramModal isOpen onClose={onClose} onConfirmReset={vi.fn()} />);

    expect(screen.getByRole("dialog", { name: "Reset Program?" })).toBeTruthy();
    expect(
      screen.getByText(
        "Are you sure you want to reset your current program? Your workout plan and profile will be cleared, but your workout history will be preserved."
      )
    ).toBeTruthy();

    const cancelBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" });
    const confirmBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Reset Program" });
    expect(cancelBtn.type).toBe("button");
    expect(confirmBtn.type).toBe("button");
    expect(cancelBtn.disabled).toBe(false);
    expect(confirmBtn.disabled).toBe(false);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(cancelBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows polite sync-pending banner with disabled confirm and zero alert", () => {
    render(<ResetProgramModal isOpen onClose={vi.fn()} onConfirmReset={vi.fn()} isSyncPending />);

    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("Still syncing your cloud data...");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry Sync" })).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Reset Program" }).disabled).toBe(true);
  });

  it("shows sync-failed alert with custom/fallback errors, invokes onRetrySync, and enforces error precedence over pending", () => {
    const onRetrySync = vi.fn();
    const { rerender } = render(
      <ResetProgramModal
        isOpen
        onClose={vi.fn()}
        onConfirmReset={vi.fn()}
        isSyncPending
        isSyncFailed
        syncError={new Error("Cloud sync offline")}
        onRetrySync={onRetrySync}
      />
    );

    expect(screen.getByRole("alert").textContent).toContain("Cloud sync offline");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByText(/Still syncing your cloud data/i)).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Reset Program" }).disabled).toBe(true);

    const retrySyncBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Retry Sync" });
    expect(retrySyncBtn.type).toBe("button");
    fireEvent.click(retrySyncBtn);
    expect(onRetrySync).toHaveBeenCalledTimes(1);

    for (const emptyErr of [null, { message: "   " }]) {
      rerender(
        <ResetProgramModal
          isOpen
          onClose={vi.fn()}
          onConfirmReset={vi.fn()}
          isSyncFailed
          syncError={emptyErr}
          onRetrySync={onRetrySync}
        />
      );
      expect(screen.getByRole("alert").textContent).toContain("Failed to sync your cloud data.");
    }
  });

  it("shows Resetting... with aria-busy, blocks double-submit and all dismissal paths while pending, and closes on resolve", async () => {
    const deferred = createDeferred<void>();
    const onConfirmReset = vi.fn(() => deferred.promise);
    const onClose = vi.fn();

    render(<ResetProgramModal isOpen onClose={onClose} onConfirmReset={onConfirmReset} />);

    fireEvent.click(screen.getByRole("button", { name: "Reset Program" }));
    expect(onConfirmReset).toHaveBeenCalledTimes(1);

    const resettingBtn = screen.getByRole<HTMLButtonElement>("button", { name: /resetting/i });
    expect(resettingBtn.disabled).toBe(true);
    expect(resettingBtn.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Cancel" }).disabled).toBe(true);

    fireEvent.click(resettingBtn);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Close modal" }));
    const dialog = screen.getByRole("dialog", { name: "Reset Program?" });
    if (dialog.parentElement) {
      fireEvent.click(dialog.parentElement);
    }

    expect(onConfirmReset).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      deferred.resolve();
      await deferred.promise;
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows role=alert error with Retry on failure, clears stale error on close + reopen, and succeeds on Retry", async () => {
    const onConfirmReset = vi
      .fn()
      .mockRejectedValueOnce(new Error("Reset write rejected"))
      .mockRejectedValueOnce(new Error("Temporary error"))
      .mockResolvedValueOnce(undefined);
    const onClose = vi.fn();

    const { rerender } = render(
      <ResetProgramModal isOpen onClose={onClose} onConfirmReset={onConfirmReset} />
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset Program" }));
    expect((await screen.findByRole("alert")).textContent).toContain("Reset write rejected");
    expect(onClose).not.toHaveBeenCalled();

    const retryBtn = screen.getByRole<HTMLButtonElement>("button", { name: "Retry" });
    expect(retryBtn.disabled).toBe(false);
    expect(retryBtn.getAttribute("aria-busy")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(<ResetProgramModal isOpen={false} onClose={onClose} onConfirmReset={onConfirmReset} />);
    rerender(<ResetProgramModal isOpen onClose={onClose} onConfirmReset={onConfirmReset} />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Reset Program" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Reset Program" }));
    await screen.findByRole("alert");

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
    expect(onConfirmReset).toHaveBeenCalledTimes(3);
  });
});

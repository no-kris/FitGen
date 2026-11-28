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

const MODAL_MODULE_PATH = "./ResetProgramModal.jsx";

async function loadResetProgramModal() {
  try {
    const mod = await import(MODAL_MODULE_PATH);
    return mod.default ?? null;
  } catch {
    return null;
  }
}

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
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

  it("renders nothing when closed and renders dialog, history-preservation copy, and type=button actions when open", async () => {
    const ResetProgramModal = await loadResetProgramModal();
    expect(ResetProgramModal).not.toBeNull();

    const onClose = vi.fn();
    const { rerender } = render(
      <ResetProgramModal
        isOpen={false}
        onClose={onClose}
        onConfirmReset={vi.fn()}
      />
    );
    expect(screen.queryByRole("dialog")).toBeNull();

    rerender(
      <ResetProgramModal isOpen onClose={onClose} onConfirmReset={vi.fn()} />
    );

    expect(
      screen.getByRole("dialog", { name: "Reset Program?" })
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Are you sure you want to reset your current program? Your workout plan and profile will be cleared, but your workout history will be preserved."
      )
    ).toBeTruthy();

    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    const confirmBtn = screen.getByRole("button", { name: "Reset Program" });
    expect(cancelBtn.getAttribute("type")).toBe("button");
    expect(confirmBtn.getAttribute("type")).toBe("button");
    expect(cancelBtn.disabled).toBe(false);
    expect(confirmBtn.disabled).toBe(false);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.click(cancelBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows distinct sync-pending status banner with disabled confirm and zero alert", async () => {
    const ResetProgramModal = await loadResetProgramModal();
    expect(ResetProgramModal).not.toBeNull();

    render(
      <ResetProgramModal
        isOpen
        onClose={vi.fn()}
        onConfirmReset={vi.fn()}
        isSyncPending
      />
    );

    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("Still syncing your cloud data...");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry Sync" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Reset Program" }).disabled
    ).toBe(true);
  });

  it("shows distinct sync-failed alert banner with Retry Sync button and never masks errors as syncing", async () => {
    const ResetProgramModal = await loadResetProgramModal();
    expect(ResetProgramModal).not.toBeNull();

    const onRetrySync = vi.fn();
    const { rerender } = render(
      <ResetProgramModal
        isOpen
        onClose={vi.fn()}
        onConfirmReset={vi.fn()}
        isSyncFailed
        syncError={new Error("Cloud sync offline")}
        onRetrySync={onRetrySync}
      />
    );

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Cloud sync offline");
    expect(screen.queryByText(/Still syncing your cloud data/i)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Reset Program" }).disabled
    ).toBe(true);

    const retrySyncBtn = screen.getByRole("button", { name: "Retry Sync" });
    expect(retrySyncBtn.getAttribute("type")).toBe("button");
    fireEvent.click(retrySyncBtn);
    expect(onRetrySync).toHaveBeenCalledTimes(1);

    rerender(
      <ResetProgramModal
        isOpen
        onClose={vi.fn()}
        onConfirmReset={vi.fn()}
        isSyncFailed
        syncError={null}
        onRetrySync={onRetrySync}
      />
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Failed to sync your cloud data."
    );
  });

  it("shows Resetting... with aria-busy, blocks double-submit and all dismissal paths while pending, and closes after resolve", async () => {
    const ResetProgramModal = await loadResetProgramModal();
    expect(ResetProgramModal).not.toBeNull();

    const deferred = createDeferred();
    const onConfirmReset = vi.fn(() => deferred.promise);
    const onClose = vi.fn();

    render(
      <ResetProgramModal
        isOpen
        onClose={onClose}
        onConfirmReset={onConfirmReset}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset Program" }));
    expect(onConfirmReset).toHaveBeenCalledTimes(1);

    const resettingBtn = screen.getByRole("button", { name: /resetting/i });
    expect(resettingBtn.disabled).toBe(true);
    expect(resettingBtn.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("button", { name: "Cancel" }).disabled).toBe(true);

    // Block double-submit, Cancel, Close modal X, and backdrop clicks while in flight
    fireEvent.click(resettingBtn);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Close modal" }));
    const dialog = screen.getByRole("dialog", { name: "Reset Program?" });
    fireEvent.click(dialog.parentElement);

    expect(onConfirmReset).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();

    await act(async () => {
      deferred.resolve(undefined);
      await deferred.promise;
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows role=alert error with Retry on failure, succeeds on retry, and clears stale error when closed and reopened", async () => {
    const ResetProgramModal = await loadResetProgramModal();
    expect(ResetProgramModal).not.toBeNull();

    const onConfirmReset = vi
      .fn()
      .mockRejectedValueOnce(new Error("Reset write rejected"))
      .mockResolvedValueOnce(undefined);
    const onClose = vi.fn();

    const { rerender } = render(
      <ResetProgramModal
        isOpen
        onClose={onClose}
        onConfirmReset={onConfirmReset}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset Program" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Reset write rejected");
    expect(onClose).not.toHaveBeenCalled();

    const retryBtn = screen.getByRole("button", { name: "Retry" });
    expect(retryBtn.disabled).toBe(false);
    expect(retryBtn.getAttribute("aria-busy")).toBe("false");

    // Closing and reopening clears stale error without requiring unmount
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    rerender(
      <ResetProgramModal
        isOpen={false}
        onClose={onClose}
        onConfirmReset={onConfirmReset}
      />
    );
    rerender(
      <ResetProgramModal
        isOpen
        onClose={onClose}
        onConfirmReset={onConfirmReset}
      />
    );

    expect(screen.queryByRole("alert")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Reset Program" })
    ).toBeTruthy();

    // Fail once more, then recover via Retry
    const retryConfirm = vi
      .fn()
      .mockRejectedValueOnce(new Error("Temporary error"))
      .mockResolvedValueOnce(undefined);
    const onCloseAfterRetry = vi.fn();

    rerender(
      <ResetProgramModal
        isOpen
        onClose={onCloseAfterRetry}
        onConfirmReset={retryConfirm}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset Program" }));
    await screen.findByRole("alert");

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => {
      expect(onCloseAfterRetry).toHaveBeenCalledTimes(1);
    });
    expect(retryConfirm).toHaveBeenCalledTimes(2);
  });
});

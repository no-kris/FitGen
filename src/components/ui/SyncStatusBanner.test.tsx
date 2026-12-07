// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, within, cleanup } from "@testing-library/react";
import SyncStatusBanner from "./SyncStatusBanner";

describe("SyncStatusBanner", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders nothing when neither pending nor failed", () => {
    const { container } = render(<SyncStatusBanner />);

    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("renders a polite status banner with decorative spinner and supports custom pendingMessage", () => {
    const { rerender } = render(<SyncStatusBanner isSyncPending isSyncFailed={false} />);

    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("Syncing your cloud data...");
    expect(status.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: "Retry Sync" })).toBeNull();

    rerender(
      <SyncStatusBanner isSyncPending pendingMessage="Refreshing workout history..." />
    );
    expect(screen.getByRole("status").textContent).toContain("Refreshing workout history...");
  });

  it("renders an alert with error.message and invokes onRetrySync on Retry Sync click", () => {
    const onRetrySync = vi.fn();
    render(
      <SyncStatusBanner
        isSyncFailed
        error={new Error("Failed to reach Firestore")}
        onRetrySync={onRetrySync}
      />
    );

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Failed to reach Firestore");

    const retryBtn = within(alert).getByRole<HTMLButtonElement>("button", {
      name: "Retry Sync",
    });
    expect(retryBtn.type).toBe("button");
    fireEvent.click(retryBtn);
    expect(onRetrySync).toHaveBeenCalledTimes(1);
  });

  it.each<[string, Error | { message?: string } | null | undefined, string | undefined, string]>([
    ["falls back to default message when error is null", null, undefined, "Failed to sync your cloud data."],
    ["falls back to default message when error.message is whitespace", { message: "   " }, undefined, "Failed to sync your cloud data."],
    ["uses custom fallbackErrorMessage when error has no message", {}, "Unable to load profile.", "Unable to load profile."],
  ])("%s", (_label, error, fallbackErrorMessage, expectedText) => {
    render(
      <SyncStatusBanner
        isSyncFailed
        error={error}
        fallbackErrorMessage={fallbackErrorMessage}
      />
    );

    expect(screen.getByRole("alert").textContent).toContain(expectedText);
  });

  it("gives error banner strict precedence when both isSyncFailed and isSyncPending are true", () => {
    render(
      <SyncStatusBanner
        isSyncPending
        isSyncFailed
        error={new Error("Permission denied")}
      />
    );

    expect(screen.getByRole("alert").textContent).toContain("Permission denied");
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByText(/syncing your cloud data/i)).toBeNull();
  });

  it.each(["mt-4", "mb-4"])(
    "forwards optional className %s to both pending and failed banners",
    (spacingClass) => {
      const { rerender } = render(
        <SyncStatusBanner isSyncPending className={spacingClass} />
      );
      expect(screen.getByRole("status").classList.contains(spacingClass)).toBe(true);

      rerender(
        <SyncStatusBanner isSyncFailed error={new Error("Offline")} className={spacingClass} />
      );
      expect(screen.getByRole("alert").classList.contains(spacingClass)).toBe(true);
    }
  );
});

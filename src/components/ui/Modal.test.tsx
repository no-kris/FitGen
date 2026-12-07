// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import Modal from "./Modal";

describe("Modal", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders nothing when isOpen is false", () => {
    const { container } = render(
      <Modal isOpen={false} onClose={vi.fn()} title="Hidden Modal">
        <p>Body</p>
      </Modal>
    );

    expect(container.firstChild).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders an accessible dialog with title, children, and type=button close control", () => {
    const onClose = vi.fn();

    render(
      <Modal isOpen={true} onClose={onClose} title="Confirm Action">
        <p>Modal body content</p>
      </Modal>
    );

    const dialog = screen.getByRole("dialog", { name: "Confirm Action" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByText("Modal body content")).toBeTruthy();

    const closeBtn = screen.getByRole("button", { name: "Close modal" });
    expect(closeBtn.getAttribute("type")).toBe("button");

    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on backdrop click and stops propagation when clicking inside dialog content", () => {
    const onClose = vi.fn();
    const { container } = render(
      <Modal isOpen={true} onClose={onClose} title="Backdrop Test">
        <p>Inner content</p>
      </Modal>
    );

    fireEvent.click(screen.getByText("Inner content"));
    fireEvent.click(screen.getByRole("dialog", { name: "Backdrop Test" }));
    expect(onClose).not.toHaveBeenCalled();

    const overlay = container.querySelector(".modal-overlay");
    expect(overlay).not.toBeNull();
    fireEvent.click(overlay as Element);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape while open, invokes latest onClose, and ignores non-Escape keys", () => {
    const firstClose = vi.fn();
    const secondClose = vi.fn();

    const { rerender } = render(
      <Modal isOpen={true} onClose={firstClose} title="Keyboard Test">
        <p>Body</p>
      </Modal>
    );

    fireEvent.keyDown(document, { key: "Enter" });
    expect(firstClose).not.toHaveBeenCalled();

    rerender(
      <Modal isOpen={true} onClose={secondClose} title="Keyboard Test">
        <p>Body</p>
      </Modal>
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(firstClose).not.toHaveBeenCalled();
    expect(secondClose).toHaveBeenCalledTimes(1);
  });

  it("cleans up the Escape keydown listener on close and unmount", () => {
    const onClose = vi.fn();

    const { rerender, unmount } = render(
      <Modal isOpen={true} onClose={onClose} title="Cleanup Test">
        <p>Body</p>
      </Modal>
    );

    rerender(
      <Modal isOpen={false} onClose={onClose} title="Cleanup Test">
        <p>Body</p>
      </Modal>
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    rerender(
      <Modal isOpen={true} onClose={onClose} title="Cleanup Test">
        <p>Body</p>
      </Modal>
    );
    unmount();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });
});

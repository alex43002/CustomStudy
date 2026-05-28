// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { renderHook, fireEvent } from "@testing-library/react";
import { useKeyboardShortcuts } from "./useKeyboardShortcuts";

describe("useKeyboardShortcuts", () => {
  it("calls the handler mapped to a pressed key", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ a: handler }));
    fireEvent.keyDown(window, { key: "a" });
    expect(handler).toHaveBeenCalledOnce();
  });

  it("normalizes the spacebar to the 'Space' key", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ Space: handler }));
    fireEvent.keyDown(window, { key: " " });
    expect(handler).toHaveBeenCalledOnce();
  });

  it("does not call a handler for an unmapped key", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ a: handler }));
    fireEvent.keyDown(window, { key: "b" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("ignores keystrokes that originate from a text input", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ a: handler }));
    const input = document.createElement("input");
    document.body.appendChild(input);
    fireEvent.keyDown(input, { key: "a" });
    expect(handler).not.toHaveBeenCalled();
    input.remove();
  });

  it("ignores keystrokes that originate from a textarea", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ a: handler }));
    const textarea = document.createElement("textarea");
    document.body.appendChild(textarea);
    fireEvent.keyDown(textarea, { key: "a" });
    expect(handler).not.toHaveBeenCalled();
    textarea.remove();
  });

  it("does nothing when disabled", () => {
    const handler = vi.fn();
    renderHook(() => useKeyboardShortcuts({ a: handler }, false));
    fireEvent.keyDown(window, { key: "a" });
    expect(handler).not.toHaveBeenCalled();
  });

  it("detaches its listener on unmount", () => {
    const handler = vi.fn();
    const { unmount } = renderHook(() => useKeyboardShortcuts({ a: handler }));
    unmount();
    fireEvent.keyDown(window, { key: "a" });
    expect(handler).not.toHaveBeenCalled();
  });
});

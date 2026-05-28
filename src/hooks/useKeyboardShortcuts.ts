"use client";

import { useEffect, useRef } from "react";

export type KeyMap = Record<string, () => void>;

/**
 * Binds keyboard shortcuts to handlers. The space key is normalized to "Space".
 * Events originating from text inputs are ignored so typing is never hijacked.
 */
export function useKeyboardShortcuts(keyMap: KeyMap, enabled = true): void {
  const keyMapRef = useRef(keyMap);
  keyMapRef.current = keyMap;

  useEffect(() => {
    if (!enabled) return;

    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable
      ) {
        return;
      }

      const key = e.key === " " ? "Space" : e.key;
      const fn = keyMapRef.current[key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [enabled]);
}

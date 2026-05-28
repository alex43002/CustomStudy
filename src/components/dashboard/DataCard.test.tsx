// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { DataCard } from "./DataCard";

const fetchMock = vi.fn();
const storage = new Map<string, string>();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ staged: true, applyOnRestart: true }),
  });
  vi.stubGlobal("fetch", fetchMock);
  // Node 25's experimental built-in localStorage clashes with jsdom's; stub a
  // clean in-memory storage so the test never depends on which one wins.
  storage.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => {
      storage.set(k, String(v));
    },
    removeItem: (k: string) => {
      storage.delete(k);
    },
    clear: () => storage.clear(),
    key: (i: number) => Array.from(storage.keys())[i] ?? null,
    get length() {
      return storage.size;
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DataCard", () => {
  it("renders the backup and restore buttons", () => {
    render(<DataCard />);
    expect(
      screen.getByRole("button", { name: /Download backup/i })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Restore from backup/i })
    ).toBeInTheDocument();
  });

  it("records the last-backup time in localStorage when the user downloads", () => {
    // Stub navigation so jsdom doesn't actually navigate.
    Object.defineProperty(window, "location", {
      writable: true,
      value: { ...window.location, href: "" },
    });

    render(<DataCard />);
    fireEvent.click(screen.getByRole("button", { name: /Download backup/i }));

    expect(localStorage.getItem("customstudy:lastBackupAt")).not.toBeNull();
  });

  it("opens the confirm dialog after a file is chosen and uploads on confirm", async () => {
    render(<DataCard />);

    // The file input is hidden; grab it via its accept attribute.
    const fileInput = document.querySelector(
      'input[type="file"]'
    ) as HTMLInputElement;
    expect(fileInput).not.toBeNull();

    const file = new File([new Uint8Array([1, 2, 3])], "backup.db", {
      type: "application/octet-stream",
    });
    Object.defineProperty(fileInput, "files", {
      value: [file],
      writable: false,
    });
    fireEvent.change(fileInput);

    // Confirm dialog opens — the chosen filename + the dialog's confirm
    // button are unique markers (the button label "Restore from backup"
    // matches the original card button too).
    await waitFor(() =>
      expect(screen.getByText("backup.db")).toBeInTheDocument()
    );
    expect(
      screen.getByRole("button", { name: /Stage Restore/i })
    ).toBeInTheDocument();

    // Click the dialog's stage button
    fireEvent.click(screen.getByRole("button", { name: /Stage Restore/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/data/restore");
  });
});

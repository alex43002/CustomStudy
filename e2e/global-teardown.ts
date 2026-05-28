import fs from "fs";

/** Deletes the throwaway E2E database after the run. */
export default function globalTeardown(): void {
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      fs.rmSync(`data/test-e2e.db${suffix}`, { force: true });
    } catch {
      // ignore
    }
  }
}

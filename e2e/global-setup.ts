import fs from "fs";

/** Removes any stale E2E database so each run starts from a clean slate. */
function removeTestDb(): void {
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      fs.rmSync(`data/test-e2e.db${suffix}`, { force: true });
    } catch {
      // ignore
    }
  }
}

export default function globalSetup(): void {
  removeTestDb();
}

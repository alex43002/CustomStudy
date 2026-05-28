"use client";

import { useEffect, useRef, useState } from "react";
import { Database, Download, Upload, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { formatRelativeDate } from "@/lib/utils";

const LAST_BACKUP_KEY = "customstudy:lastBackupAt";

/**
 * Two-button data-safety panel on the dashboard.
 *
 * - **Download backup**: hits GET /api/data/backup which streams a consistent
 *   SQLite snapshot. Records the local time in localStorage so the user
 *   remembers when they last grabbed one.
 * - **Restore from backup**: file picker → confirm dialog → POST upload.
 *   The actual swap happens at the next server start (instrumentation.ts);
 *   the UI just tells the user to restart.
 */
export function DataCard() {
  const [restoreFile, setRestoreFile] = useState<File | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const raw = localStorage.getItem(LAST_BACKUP_KEY);
    if (raw) {
      const n = Number(raw);
      if (Number.isFinite(n)) setLastBackupAt(n);
    }
  }, []);

  const handleBackup = () => {
    // Navigating to the route triggers the browser download.
    window.location.href = "/api/data/backup";
    const now = Date.now();
    localStorage.setItem(LAST_BACKUP_KEY, String(now));
    setLastBackupAt(now);
    toast.success("Backup download started");
  };

  const handlePickFile = () => inputRef.current?.click();

  const handleFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreFile(file);
    setConfirmOpen(true);
    // Reset input so picking the same file again still fires onChange.
    e.target.value = "";
  };

  const handleConfirmRestore = async () => {
    if (!restoreFile) return;
    setConfirmOpen(false);
    setUploading(true);
    try {
      const form = new FormData();
      form.set("file", restoreFile);
      const res = await fetch("/api/data/restore", {
        method: "POST",
        body: form,
      });
      const body = (await res.json()) as { staged?: boolean; error?: string };
      if (!res.ok) throw new Error(body.error ?? "Restore failed");
      toast.success(
        "Restore staged — restart the server to apply (a copy of your current DB will be saved alongside)."
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Restore failed");
    } finally {
      setUploading(false);
      setRestoreFile(null);
    }
  };

  return (
    <section className="glass rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <Database className="h-4 w-4 text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Data</h2>
        <span className="text-xs text-muted-foreground">
          Backup &amp; restore the SQLite database
        </span>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={handleBackup}
          className="gap-1.5 rounded-lg border-white/10"
        >
          <Download className="h-3.5 w-3.5" />
          Download backup
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={handlePickFile}
          disabled={uploading}
          className="gap-1.5 rounded-lg border-white/10"
        >
          <Upload className="h-3.5 w-3.5" />
          {uploading ? "Uploading…" : "Restore from backup"}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept=".db,.sqlite,.sqlite3,application/octet-stream"
          className="hidden"
          onChange={handleFileChosen}
        />
      </div>

      {lastBackupAt !== null && (
        <p className="text-[11px] text-muted-foreground mt-2">
          Last downloaded {formatRelativeDate(lastBackupAt)}
        </p>
      )}

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="bg-background border-white/10">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400" />
              Restore from backup
            </DialogTitle>
            <DialogDescription>
              This replaces your live database at the next server restart. A
              safety copy of your current DB will be saved alongside it
              (named <span className="font-mono">customstudy-pre-restore-…</span>).
            </DialogDescription>
          </DialogHeader>
          {restoreFile && (
            <div className="rounded-xl border border-white/10 bg-muted/40 px-3 py-2 text-xs">
              <p className="text-foreground font-medium">{restoreFile.name}</p>
              <p className="text-muted-foreground">
                {(restoreFile.size / 1024).toFixed(1)} KB
              </p>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => {
                setConfirmOpen(false);
                setRestoreFile(null);
              }}
              className="rounded-lg"
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmRestore}
              className="rounded-lg bg-amber-500 hover:bg-amber-600 text-black"
            >
              Stage Restore
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

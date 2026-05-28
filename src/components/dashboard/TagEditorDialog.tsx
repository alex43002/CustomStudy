"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import type { StudySetWithStats } from "@/types";

interface TagEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  setId: string;
  setName: string;
  initialTags: string[];
  /** Receives the updated set after a successful save. */
  onSaved?: (updated: StudySetWithStats) => void;
}

/**
 * Comma-separated tag editor with live chip preview. PATCHes the study set
 * on save and pipes the updated record back to the parent so the dashboard
 * filter chips refresh.
 */
export function TagEditorDialog({
  open,
  onOpenChange,
  setId,
  setName,
  initialTags,
  onSaved,
}: TagEditorDialogProps) {
  const [text, setText] = useState(initialTags.join(", "));
  const [saving, setSaving] = useState(false);

  // Resync the input when the dialog reopens with potentially-changed initialTags.
  useEffect(() => {
    if (open) setText(initialTags.join(", "));
  }, [open, initialTags]);

  const parsed = parseTagsText(text);

  const removeTag = (name: string) => {
    setText(parsed.filter((t) => t !== name).join(", "));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/study-sets/${setId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags: parsed }),
      });
      const body = (await res.json()) as
        | StudySetWithStats
        | { error?: string };
      if (!res.ok) {
        const err = (body as { error?: string }).error ?? "Failed to save tags";
        throw new Error(err);
      }
      onSaved?.(body as StudySetWithStats);
      toast.success(`Tags updated for "${setName}"`);
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save tags");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-background border-white/10">
        <DialogHeader>
          <DialogTitle>Edit tags</DialogTitle>
          <DialogDescription>
            Comma-separated tags for{" "}
            <span className="text-foreground font-medium">{setName}</span>.
            Each tag is 1–32 characters: letters, numbers, spaces, dashes, slashes,
            dots, underscores.
          </DialogDescription>
        </DialogHeader>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Networking, Cloud, Certification"
          className="w-full rounded-lg bg-muted/50 border border-white/10 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
          autoFocus
        />

        {parsed.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {parsed.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full border border-primary/30 bg-primary/10 text-primary"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  className="hover:text-foreground"
                  aria-label={`Remove ${tag}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="rounded-lg"
          >
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving} className="rounded-lg">
            {saving ? "Saving…" : "Save tags"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Comma-separated, trimmed, dedupe-case-insensitive — same as the server. */
function parseTagsText(text: string): string[] {
  return Array.from(
    new Map(
      text
        .split(",")
        .map((t) => t.trim())
        .filter((t) => t.length > 0)
        .map((t) => [t.toLowerCase(), t])
    ).values()
  );
}

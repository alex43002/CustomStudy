"use client";

import { useState, useCallback } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { FileDropzone } from "./FileDropzone";
import { Plus, FileText, Type, X } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type SourceKind = "text" | "pdf";

interface InputSource {
  id: string;
  kind: SourceKind;
  content: string;
  label: string;
}

interface InputSourceListProps {
  onChange: (combinedText: string, readyCount: number) => void;
  disabled?: boolean;
}

let counter = 0;
const newId = () => `src-${++counter}-${Date.now()}`;

/**
 * Manages an arbitrary list of study-material sources — any mix of pasted text
 * blocks and uploaded PDFs. All ready sources are concatenated (with labelled
 * separators) into one source string for AI generation.
 */
export function InputSourceList({ onChange, disabled }: InputSourceListProps) {
  const [sources, setSources] = useState<InputSource[]>([
    { id: newId(), kind: "text", content: "", label: "Text 1" },
  ]);

  const emit = useCallback(
    (list: InputSource[]) => {
      const ready = list.filter((s) => s.content.trim().length > 0);
      const combined = ready
        .map((s) => `=== Source: ${s.label} ===\n${s.content.trim()}`)
        .join("\n\n");
      onChange(combined, ready.length);
    },
    [onChange]
  );

  const update = (list: InputSource[]) => {
    setSources(list);
    emit(list);
  };

  const addText = () => {
    const n = sources.filter((s) => s.kind === "text").length + 1;
    update([
      ...sources,
      { id: newId(), kind: "text", content: "", label: `Text ${n}` },
    ]);
  };

  const addPdf = () => {
    update([...sources, { id: newId(), kind: "pdf", content: "", label: "PDF" }]);
  };

  const removeSource = (id: string) => {
    update(sources.filter((s) => s.id !== id));
  };

  const setContent = (id: string, content: string, label?: string) => {
    update(
      sources.map((s) =>
        s.id === id ? { ...s, content, label: label ?? s.label } : s
      )
    );
  };

  const totalChars = sources.reduce((sum, s) => sum + s.content.trim().length, 0);

  return (
    <div className="space-y-3">
      <AnimatePresence initial={false}>
        {sources.map((source) => (
          <motion.div
            key={source.id}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="glass rounded-xl p-3 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                {source.kind === "text" ? (
                  <Type className="h-3 w-3" />
                ) : (
                  <FileText className="h-3 w-3" />
                )}
                {source.label}
              </span>
              {sources.length > 1 && (
                <button
                  onClick={() => removeSource(source.id)}
                  disabled={disabled}
                  className="text-muted-foreground hover:text-red-400 transition-colors"
                  aria-label="Remove source"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {source.kind === "text" ? (
              <Textarea
                value={source.content}
                onChange={(e) => setContent(source.id, e.target.value)}
                disabled={disabled}
                placeholder="Paste study notes, documentation, or any material…"
                className="min-h-[120px] bg-muted/40 border-white/10 focus-visible:ring-primary/40 resize-none text-sm scrollbar-thin"
              />
            ) : (
              <FileDropzone
                disabled={disabled}
                onTextExtracted={(text, fileName) =>
                  setContent(source.id, text, fileName || "PDF")
                }
              />
            )}
          </motion.div>
        ))}
      </AnimatePresence>

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addText}
            disabled={disabled}
            className="gap-1.5 rounded-lg border-white/10 text-xs"
          >
            <Plus className="h-3 w-3" />
            Text block
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addPdf}
            disabled={disabled}
            className="gap-1.5 rounded-lg border-white/10 text-xs"
          >
            <Plus className="h-3 w-3" />
            PDF
          </Button>
        </div>
        <span className="text-xs text-muted-foreground">
          {totalChars.toLocaleString()} characters
        </span>
      </div>
    </div>
  );
}

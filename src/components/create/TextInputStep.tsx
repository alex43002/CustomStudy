"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { InputSourceList } from "./InputSourceList";
import { Sparkles, Minus, Plus } from "lucide-react";
import type { GenerationCounts } from "@/types";

const PER_TYPE_MAX = 30;
const TOTAL_MAX = 60;

interface TextInputStepProps {
  mode: "create" | "expand";
  onGenerate: (data: {
    name: string;
    description: string;
    sourceText: string;
    counts: GenerationCounts;
  }) => void;
  isLoading: boolean;
}

export function TextInputStep({ mode, onGenerate, isLoading }: TextInputStepProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [readyCount, setReadyCount] = useState(0);
  const [counts, setCounts] = useState<GenerationCounts>({
    flashcard: 15,
    mcq: 15,
    freeResponse: 10,
  });

  const total = counts.flashcard + counts.mcq + counts.freeResponse;
  const hasEnoughContent = sourceText.trim().length > 50;
  const canGenerate =
    hasEnoughContent &&
    total >= 1 &&
    total <= TOTAL_MAX &&
    (mode === "expand" || name.trim().length > 0);

  const setCount = (key: keyof GenerationCounts, value: number) => {
    setCounts((c) => ({
      ...c,
      [key]: Math.max(0, Math.min(PER_TYPE_MAX, value)),
    }));
  };

  const handleGenerate = () => {
    if (!canGenerate) return;
    onGenerate({
      name: name.trim(),
      description: description.trim(),
      sourceText,
      counts,
    });
  };

  return (
    <div className="space-y-6">
      {mode === "create" && (
        <>
          <div className="space-y-2">
            <Label htmlFor="set-name">Study Set Name</Label>
            <Input
              id="set-name"
              placeholder="e.g. AWS Networking Fundamentals"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={isLoading}
              className="bg-muted/50 border-white/10 focus-visible:ring-primary/40"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="set-desc">
              Description <span className="text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="set-desc"
              placeholder="Brief description of the topic"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isLoading}
              className="bg-muted/50 border-white/10 focus-visible:ring-primary/40"
            />
          </div>
        </>
      )}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Study Material</Label>
          {readyCount > 0 && (
            <span className="text-xs text-muted-foreground">
              {readyCount} source{readyCount !== 1 ? "s" : ""} ready
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Add as many text blocks and PDFs as you like — they are combined into
          one body of study material.
        </p>
        <InputSourceList
          disabled={isLoading}
          onChange={(combined, count) => {
            setSourceText(combined);
            setReadyCount(count);
          }}
        />
        {sourceText.length > 0 && !hasEnoughContent && (
          <p className="text-xs text-orange-400">
            Add more content — at least 50 characters needed.
          </p>
        )}
      </div>

      {/* Generation amounts */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>How much to generate</Label>
          <span
            className={
              total > TOTAL_MAX
                ? "text-xs text-red-400"
                : "text-xs text-muted-foreground"
            }
          >
            {total} total{total > TOTAL_MAX ? ` · max ${TOTAL_MAX}` : ""}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Choose how many of each activity to create. Every question is unique —
          no duplicates or reworded repeats.
        </p>
        <div className="grid grid-cols-3 gap-2">
          <CountStepper
            label="Flashcards"
            value={counts.flashcard}
            disabled={isLoading}
            onChange={(v) => setCount("flashcard", v)}
          />
          <CountStepper
            label="MCQ"
            value={counts.mcq}
            disabled={isLoading}
            onChange={(v) => setCount("mcq", v)}
          />
          <CountStepper
            label="Free response"
            value={counts.freeResponse}
            disabled={isLoading}
            onChange={(v) => setCount("freeResponse", v)}
          />
        </div>
      </div>

      <Button
        onClick={handleGenerate}
        disabled={!canGenerate || isLoading}
        size="lg"
        className="w-full gap-2 rounded-xl"
      >
        <Sparkles className="h-4 w-4" />
        {mode === "expand" ? "Generate More Content" : "Generate Study Content"}
      </Button>
    </div>
  );
}

function CountStepper({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  return (
    <div className="glass rounded-xl p-3 flex flex-col items-center gap-2">
      <span className="text-[11px] text-muted-foreground text-center leading-tight">
        {label}
      </span>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={disabled || value <= 0}
          onClick={() => onChange(value - 1)}
          className="h-7 w-7 rounded-lg border-white/10"
          aria-label={`Fewer ${label}`}
        >
          <Minus className="h-3 w-3" />
        </Button>
        <span className="text-lg font-bold text-foreground w-7 text-center">
          {value}
        </span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={disabled || value >= PER_TYPE_MAX}
          onClick={() => onChange(value + 1)}
          className="h-7 w-7 rounded-lg border-white/10"
          aria-label={`More ${label}`}
        >
          <Plus className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Play, Clock, Minus, Plus, AlertCircle } from "lucide-react";
import { RubricSummary } from "@/components/rubric/RubricSummary";
import { getModeRubric } from "@/lib/rubrics";
import { estimateReadingMinutes } from "@/lib/utils";
import type { SessionType } from "@/types";

interface SessionConfigProps {
  mode: SessionType;
  maxCounts: { flashcard: number; mcq: number; freeResponse: number; total: number };
  onStart: (count: number) => void;
}

function getConfig(mode: SessionType, maxCounts: SessionConfigProps["maxCounts"]) {
  switch (mode) {
    case "flashcard":
      return { max: maxCounts.flashcard, hardMax: maxCounts.flashcard };
    case "mcq":
      return { max: Math.min(maxCounts.mcq, 25), hardMax: 25 };
    case "freeResponse":
      return { max: Math.min(maxCounts.freeResponse, 50), hardMax: 50 };
    case "adaptive":
      return { max: Math.min(maxCounts.total, 30), hardMax: 30 };
  }
}

export function SessionConfig({ mode, maxCounts, onStart }: SessionConfigProps) {
  const config = getConfig(mode, maxCounts);
  const empty = config.max === 0;
  // Defensive lower bound for the non-empty path so the slider can't render
  // with `max=0`. The empty path is rendered before this matters.
  const max = Math.max(1, config.max);
  const [count, setCount] = useState(Math.min(10, max));

  const clamp = (n: number) => Math.max(1, Math.min(max, n));
  const pct = (count / max) * 100;

  if (empty) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="glass rounded-2xl p-5 space-y-4"
      >
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/20 bg-amber-500/[0.04] px-3 py-2.5">
          <AlertCircle className="h-4 w-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed text-amber-200/90">
            No questions of this type yet. Add Material or pick a different mode.
          </p>
        </div>
        <Button
          disabled
          className="w-full gap-2 rounded-xl"
          size="lg"
          aria-label="Start session disabled — no questions available"
        >
          <Play className="h-4 w-4" />
          Start Session
        </Button>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="glass rounded-2xl p-5 space-y-5"
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-foreground">Questions</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Max {max} · {config.hardMax} limit
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCount((c) => clamp(c - 1))}
            disabled={count <= 1}
            className="h-8 w-8 rounded-lg border-white/10"
            aria-label="Decrease question count"
          >
            <Minus className="h-3.5 w-3.5" />
          </Button>
          <div className="text-center min-w-[3rem]">
            <span className="text-2xl font-bold text-foreground">{count}</span>
            <p className="text-[10px] text-muted-foreground flex items-center gap-1 justify-center">
              <Clock className="h-2.5 w-2.5" />~{estimateReadingMinutes(count)} min
            </p>
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => setCount((c) => clamp(c + 1))}
            disabled={count >= max}
            className="h-8 w-8 rounded-lg border-white/10"
            aria-label="Increase question count"
          >
            <Plus className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Slider — single-step granularity */}
      <div className="relative h-2 rounded-full bg-white/[0.06]">
        <div
          className="absolute top-0 left-0 h-full rounded-full bg-primary transition-all"
          style={{ width: `${pct}%` }}
        />
        <input
          type="range"
          min={1}
          max={max}
          step={1}
          value={count}
          onChange={(e) => setCount(clamp(Number(e.target.value)))}
          className="absolute inset-0 w-full opacity-0 cursor-pointer h-full"
          aria-label="Question count"
        />
      </div>

      <div className="flex justify-between text-xs text-muted-foreground">
        <span>1</span>
        <span>{max}</span>
      </div>

      <RubricSummary rubric={getModeRubric(mode)} />

      <Button onClick={() => onStart(count)} className="w-full gap-2 rounded-xl" size="lg">
        <Play className="h-4 w-4" />
        Start Session
      </Button>
    </motion.div>
  );
}

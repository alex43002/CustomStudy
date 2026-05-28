"use client";

import { Flame } from "lucide-react";

interface StreakCardProps {
  current: number;
  best: number;
}

export function StreakCard({ current, best }: StreakCardProps) {
  const active = current > 0;

  return (
    <div className="glass rounded-xl p-4">
      <div className="flex items-center gap-2 mb-1">
        <Flame
          className={`h-3.5 w-3.5 ${active ? "text-orange-400" : "text-muted-foreground"}`}
        />
        <span className="text-xs text-muted-foreground">Study streak</span>
      </div>
      <p className="font-semibold text-foreground">
        {current} day{current !== 1 ? "s" : ""}
      </p>
      <p className="text-xs text-muted-foreground mt-0.5">Best: {best}</p>
    </div>
  );
}

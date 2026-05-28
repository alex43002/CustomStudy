"use client";

import { motion } from "framer-motion";
import type { TopicAccuracy } from "@/types";

interface TopicBreakdownChartProps {
  data: TopicAccuracy[];
}

function barColor(proficiency: number): string {
  if (proficiency >= 0.8) return "#22c55e";
  if (proficiency >= 0.5) return "#3b82f6";
  if (proficiency >= 0.25) return "#f59e0b";
  return "#ef4444";
}

export function TopicBreakdownChart({ data }: TopicBreakdownChartProps) {
  if (data.length === 0) {
    return (
      <div className="glass rounded-2xl p-8 text-center">
        <p className="text-sm text-muted-foreground">No topics to display yet.</p>
      </div>
    );
  }

  return (
    <div className="glass rounded-2xl p-5">
      <h3 className="text-sm font-semibold text-foreground mb-4">
        Proficiency by Topic
      </h3>
      <div className="space-y-3">
        {data.map((topic, i) => {
          const pct = Math.round(topic.proficiency * 100);
          return (
            <div key={topic.topicName} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-foreground truncate pr-2">
                  {topic.topicName}
                </span>
                <span className="text-muted-foreground flex-shrink-0">
                  {pct}% · {topic.questionCount}Q
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{ backgroundColor: barColor(topic.proficiency) }}
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.7, delay: i * 0.05, ease: "easeOut" }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

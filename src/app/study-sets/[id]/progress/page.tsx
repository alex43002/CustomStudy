"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { Navbar } from "@/components/layout/Navbar";
import { ScoreTrendChart } from "@/components/progress/ScoreTrendChart";
import { TopicBreakdownChart } from "@/components/progress/TopicBreakdownChart";
import { StreakCard } from "@/components/progress/StreakCard";
import { Brain, Layers, Target } from "lucide-react";
import { toast } from "sonner";
import type { ProgressStats } from "@/types";

export default function ProgressPage() {
  const { id } = useParams<{ id: string }>();
  const [stats, setStats] = useState<ProgressStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/study-sets/${id}/stats`);
        if (!res.ok) throw new Error();
        setStats((await res.json()) as ProgressStats);
      } catch {
        toast.error("Failed to load progress");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              Progress
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Your performance trends and topic mastery over time.
            </p>
          </div>

          {loading && (
            <div className="flex items-center justify-center py-32">
              <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            </div>
          )}

          {!loading && stats && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              {/* Summary cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <StreakCard
                  current={stats.currentStreak}
                  best={stats.bestStreak}
                />
                <SummaryCard
                  icon={Brain}
                  label="Sessions"
                  value={String(stats.totalSessions)}
                />
                <SummaryCard
                  icon={Layers}
                  label="Questions answered"
                  value={String(stats.totalQuestionsAnswered)}
                />
                <SummaryCard
                  icon={Target}
                  label="Average score"
                  value={`${stats.averageScore}%`}
                />
              </div>

              <ScoreTrendChart data={stats.scoreTrend} />
              <TopicBreakdownChart data={stats.topicAccuracy} />
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="glass rounded-xl p-4">
      <div className="flex items-center gap-2 mb-1">
        <Icon className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">{label}</span>
      </div>
      <p className="font-semibold text-foreground">{value}</p>
    </div>
  );
}

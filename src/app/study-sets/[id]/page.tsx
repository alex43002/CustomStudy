"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useParams } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { ModeSelector } from "@/components/study/ModeSelector";
import { SessionConfig } from "@/components/study/SessionConfig";
import { ProgressRing } from "@/components/dashboard/ProgressRing";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Trash2,
  Layers,
  Brain,
  BookOpen,
  BookOpenText,
  Clock,
  Plus,
  ListChecks,
  TrendingUp,
} from "lucide-react";
import { formatRelativeDate } from "@/lib/utils";
import { RubricSummary } from "@/components/rubric/RubricSummary";
import { RUBRICS } from "@/lib/rubrics";
import { toast } from "sonner";
import type { StudySetWithStats, SessionType } from "@/types";

export default function StudySetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [set, setSet] = useState<StudySetWithStats | null>(null);
  const [selectedMode, setSelectedMode] = useState<SessionType | null>(null);
  const [questionCounts, setQuestionCounts] = useState({
    flashcard: 0, mcq: 0, freeResponse: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [setRes, countsRes] = await Promise.all([
          fetch(`/api/study-sets/${id}`),
          fetch(`/api/questions/${id}?counts=true`),
        ]);
        const setData = await setRes.json() as StudySetWithStats;
        const counts = await countsRes.json() as {
          flashcard: number;
          mcq: number;
          freeResponse: number;
        };

        setSet(setData);
        setQuestionCounts(counts);
      } catch {
        toast.error("Failed to load study set");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const handleStart = (count: number) => {
    if (!selectedMode) return;
    router.push(`/study-sets/${id}/study?mode=${selectedMode}&count=${count}`);
  };

  const handleDelete = async () => {
    if (!confirm(`Delete "${set?.name}"? This cannot be undone.`)) return;
    await fetch(`/api/study-sets/${id}`, { method: "DELETE" });
    toast.success("Study set deleted");
    router.push("/");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!set) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Study set not found.</p>
        <Button onClick={() => router.push("/")} variant="outline">Back to Dashboard</Button>
      </div>
    );
  }

  const profPct = Math.round(set.avgProficiency * 100);
  const total = questionCounts.flashcard + questionCounts.mcq + questionCounts.freeResponse;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <h1 className="text-3xl font-bold tracking-tight text-foreground">{set.name}</h1>
              {set.description && (
                <p className="text-muted-foreground text-sm mt-1.5">{set.description}</p>
              )}
            </div>
            <Button variant="ghost" size="icon" onClick={handleDelete}
              className="text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-xl">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>

          {/* Quick actions */}
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="gap-1.5 rounded-lg border-white/10">
              <Link href={`/study-sets/${id}/read`}>
                <BookOpenText className="h-3.5 w-3.5" />
                Study Guide
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5 rounded-lg border-white/10">
              <Link href={`/study-sets/${id}/expand`}>
                <Plus className="h-3.5 w-3.5" />
                Add Material
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5 rounded-lg border-white/10">
              <Link href={`/study-sets/${id}/questions`}>
                <ListChecks className="h-3.5 w-3.5" />
                Question Bank
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="gap-1.5 rounded-lg border-white/10">
              <Link href={`/study-sets/${id}/progress`}>
                <TrendingUp className="h-3.5 w-3.5" />
                Progress
              </Link>
            </Button>
          </div>

          {/* Stats bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { icon: Layers, label: "Questions", value: total },
              { icon: BookOpen, label: "Topics", value: set.topicCount },
              { icon: Brain, label: "Sessions", value: set.sessionCount },
              {
                icon: Clock,
                label: "Last studied",
                value: set.lastStudiedAt ? formatRelativeDate(set.lastStudiedAt) : "Never",
              },
            ].map(({ icon: Icon, label, value }) => (
              <div key={label} className="glass rounded-xl p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Icon className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{label}</span>
                </div>
                <p className="font-semibold text-foreground">{value}</p>
              </div>
            ))}
          </div>

          {/* Proficiency */}
          <div className="glass rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-5">
              <div className="relative flex-shrink-0">
                <ProgressRing value={set.avgProficiency} size={64} strokeWidth={5} />
                <span className="absolute inset-0 flex items-center justify-center text-sm font-semibold">
                  {profPct}%
                </span>
              </div>
              <div>
                <p className="font-semibold text-foreground">Overall Proficiency</p>
                {set.weakTopics.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    <span className="text-xs text-muted-foreground">Needs work:</span>
                    {set.weakTopics.map((t) => (
                      <Badge key={t} variant="outline"
                        className="text-[10px] px-2 py-0 border-orange-500/30 text-orange-400 bg-orange-500/5">
                        {t}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground mt-0.5">All topics looking good!</p>
                )}
              </div>
            </div>
            <RubricSummary rubric={RUBRICS.proficiency} />
          </div>

          {/* Mode selector + config */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground">Choose Study Mode</h2>
              <ModeSelector
                selected={selectedMode}
                onSelect={setSelectedMode}
                questionCounts={questionCounts}
              />
            </div>

            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-foreground">Configure Session</h2>
              {selectedMode ? (
                <SessionConfig
                  mode={selectedMode}
                  maxCounts={{ ...questionCounts, total }}
                  onStart={handleStart}
                />
              ) : (
                <div className="glass rounded-2xl p-8 text-center text-sm text-muted-foreground">
                  Select a study mode to begin
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

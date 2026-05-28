"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { QuestionBankTable } from "@/components/questions/QuestionBankTable";
import {
  QuestionEditDialog,
  type QuestionFormData,
} from "@/components/questions/QuestionEditDialog";
import { Search, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Question, QuestionType } from "@/types";

type TypeFilter = QuestionType | "all";

export default function QuestionBankPage() {
  const { id } = useParams<{ id: string }>();

  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [difficultyFilter, setDifficultyFilter] = useState(0); // 0 = all
  const [topicFilter, setTopicFilter] = useState("all");
  const [showHidden, setShowHidden] = useState(true);
  const [starredOnly, setStarredOnly] = useState(false);

  const [editing, setEditing] = useState<Question | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/questions/${id}?all=true`);
        setQuestions((await res.json()) as Question[]);
      } catch {
        toast.error("Failed to load questions");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  /** Topic names for the filter dropdown. */
  const topicNames = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) if (q.topicName) set.add(q.topicName);
    return [...set].sort();
  }, [questions]);

  /** Topic {id,name} pairs for the create-question topic picker. */
  const topicOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const q of questions) {
      if (q.topicId && q.topicName) map.set(q.topicId, q.topicName);
    }
    return [...map.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [questions]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (!showHidden && q.hidden) return false;
      if (starredOnly && !q.starred) return false;
      if (typeFilter !== "all" && q.type !== typeFilter) return false;
      if (difficultyFilter !== 0 && q.difficulty !== difficultyFilter) return false;
      if (topicFilter !== "all" && q.topicName !== topicFilter) return false;
      if (
        term &&
        !q.front.toLowerCase().includes(term) &&
        !q.back.toLowerCase().includes(term)
      ) {
        return false;
      }
      return true;
    });
  }, [questions, search, typeFilter, difficultyFilter, topicFilter, showHidden, starredOnly]);

  const patch = async (questionId: string, body: object) => {
    await fetch(`/api/questions/${id}/${questionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  };

  const handleStar = async (q: Question) => {
    setQuestions((prev) =>
      prev.map((x) => (x.id === q.id ? { ...x, starred: !x.starred } : x))
    );
    await patch(q.id, { starred: !q.starred });
  };

  const handleHide = async (q: Question) => {
    setQuestions((prev) =>
      prev.map((x) => (x.id === q.id ? { ...x, hidden: !x.hidden } : x))
    );
    await patch(q.id, { hidden: !q.hidden });
    toast.success(q.hidden ? "Question restored" : "Question hidden from sessions");
  };

  const handleEdit = (q: Question) => {
    setEditing(q);
    setDialogOpen(true);
  };

  const handleAdd = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const handleSubmit = async (data: QuestionFormData) => {
    if (editing) {
      const patchBody = {
        front: data.front,
        back: data.back,
        options: data.options,
        difficulty: data.difficulty,
      };
      setQuestions((prev) =>
        prev.map((x) => (x.id === editing.id ? { ...x, ...patchBody } : x))
      );
      await patch(editing.id, patchBody);
      toast.success("Question updated");
      return;
    }

    try {
      const res = await fetch(`/api/questions/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const created = (await res.json()) as Question & { error?: string };
      if (!res.ok) {
        toast.error(created.error ?? "Failed to add question");
        return;
      }
      setQuestions((prev) => [created, ...prev]);
      toast.success("Question added");
    } catch {
      toast.error("Failed to add question");
    }
  };

  const handleDelete = async (q: Question) => {
    if (!confirm("Delete this question permanently?")) return;
    setQuestions((prev) => prev.filter((x) => x.id !== q.id));
    await fetch(`/api/questions/${id}/${q.id}`, { method: "DELETE" });
    toast.success("Question deleted");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-foreground">
                Question Bank
              </h1>
              <p className="text-muted-foreground text-sm mt-1">
                {questions.length} question{questions.length !== 1 ? "s" : ""} ·
                Browse, add, edit, star, or hide. Hidden questions are skipped in
                study sessions.
              </p>
            </div>
            <Button onClick={handleAdd} className="gap-2 rounded-xl flex-shrink-0">
              <Plus className="h-4 w-4" />
              Add Question
            </Button>
          </div>

          {/* Filters */}
          <div className="glass rounded-2xl p-4 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions and answers…"
                className="pl-9 bg-muted/50 border-white/10 focus-visible:ring-primary/40"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <FilterChip active={typeFilter === "all"} onClick={() => setTypeFilter("all")}>
                All types
              </FilterChip>
              <FilterChip active={typeFilter === "flashcard"} onClick={() => setTypeFilter("flashcard")}>
                Flashcard
              </FilterChip>
              <FilterChip active={typeFilter === "mcq"} onClick={() => setTypeFilter("mcq")}>
                MCQ
              </FilterChip>
              <FilterChip
                active={typeFilter === "freeResponse"}
                onClick={() => setTypeFilter("freeResponse")}
              >
                Free Response
              </FilterChip>

              <span className="w-px h-5 bg-white/10 mx-1" />

              <FilterChip active={difficultyFilter === 0} onClick={() => setDifficultyFilter(0)}>
                Any difficulty
              </FilterChip>
              {[1, 2, 3, 4, 5].map((d) => (
                <FilterChip
                  key={d}
                  active={difficultyFilter === d}
                  onClick={() => setDifficultyFilter(d)}
                >
                  {d}
                </FilterChip>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {topicNames.length > 0 && (
                <select
                  value={topicFilter}
                  onChange={(e) => setTopicFilter(e.target.value)}
                  className="h-8 rounded-lg bg-muted/50 border border-white/10 text-xs text-foreground px-2 focus:outline-none focus:ring-1 focus:ring-primary/40"
                >
                  <option value="all">All topics</option>
                  {topicNames.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              )}
              <FilterChip active={starredOnly} onClick={() => setStarredOnly((v) => !v)}>
                Starred only
              </FilterChip>
              <FilterChip active={showHidden} onClick={() => setShowHidden((v) => !v)}>
                Show hidden
              </FilterChip>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-24">
              <div className="w-8 h-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
            </div>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Showing {filtered.length} of {questions.length}
              </p>
              <QuestionBankTable
                questions={filtered}
                onStar={handleStar}
                onHide={handleHide}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            </>
          )}
        </div>
      </main>

      <QuestionEditDialog
        question={editing}
        topics={topicOptions}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onSubmit={handleSubmit}
      />
    </div>
  );
}

function FilterChip({
  children,
  active,
  onClick,
}: {
  children: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "h-8 px-3 rounded-lg text-xs font-medium border transition-all",
        active
          ? "bg-primary/20 border-primary/40 text-primary"
          : "border-white/10 text-muted-foreground hover:border-white/20"
      )}
    >
      {children}
    </button>
  );
}

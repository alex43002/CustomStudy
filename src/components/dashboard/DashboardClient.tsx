"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudySetCard } from "./StudySetCard";
import { EmptyState } from "./EmptyState";
import { DashboardFilters } from "./DashboardFilters";
import type { StudySetWithStats } from "@/types";

interface DashboardClientProps {
  initialSets: StudySetWithStats[];
  initialTags: { name: string; count: number }[];
}

/**
 * The dashboard's interactive shell: holds the working list of sets, the
 * filter state (query / favorites / tags), and dispatches PATCH updates
 * via per-card callbacks. Filtering runs client-side over the full list.
 */
export function DashboardClient({
  initialSets,
  initialTags,
}: DashboardClientProps) {
  const [sets, setSets] = useState<StudySetWithStats[]>(initialSets);
  const [tags, setTags] = useState(initialTags);
  const [query, setQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());

  // Refresh the tag list when a card's tags change so the chip row stays accurate.
  const refreshTags = async () => {
    try {
      const res = await fetch("/api/study-sets/tags");
      if (!res.ok) return;
      const body = (await res.json()) as {
        tags: { name: string; count: number }[];
      };
      setTags(body.tags);
    } catch {
      // best-effort; the next dashboard load will catch up
    }
  };

  // Prune selected tag chips that no longer exist after a refresh.
  useEffect(() => {
    setSelectedTags((prev) => {
      const next = new Set<string>();
      const live = new Set(tags.map((t) => t.name));
      for (const name of prev) if (live.has(name)) next.add(name);
      return next.size === prev.size ? prev : next;
    });
  }, [tags]);

  const onCardUpdate = (updated: StudySetWithStats) => {
    setSets((curr) =>
      curr.map((s) => (s.id === updated.id ? updated : s))
    );
    refreshTags();
  };

  const toggleTag = (name: string) => {
    setSelectedTags((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sets.filter((s) => {
      if (favoritesOnly && !s.isFavorite) return false;
      if (
        selectedTags.size > 0 &&
        !s.tags.some((t) => selectedTags.has(t))
      ) {
        return false;
      }
      if (q.length > 0) {
        const hay = `${s.name} ${s.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sets, query, favoritesOnly, selectedTags]);

  return (
    <>
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Study Library
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {sets.length === 0
              ? "No study sets yet"
              : `${sets.length} study set${sets.length !== 1 ? "s" : ""}${
                  filtered.length !== sets.length
                    ? ` · ${filtered.length} match${filtered.length === 1 ? "" : "es"} filters`
                    : ""
                }`}
          </p>
        </div>
        {sets.length > 0 && (
          <Button asChild className="gap-2 rounded-xl">
            <Link href="/study-sets/new">
              <Plus className="h-4 w-4" />
              New Study Set
            </Link>
          </Button>
        )}
      </div>

      {sets.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <DashboardFilters
            query={query}
            onQueryChange={setQuery}
            favoritesOnly={favoritesOnly}
            onFavoritesChange={setFavoritesOnly}
            allTags={tags}
            selectedTags={selectedTags}
            onTagToggle={toggleTag}
          />

          {filtered.length === 0 ? (
            <div className="glass rounded-2xl p-10 text-center text-sm text-muted-foreground">
              No study sets match the current filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((set, i) => (
                <StudySetCard
                  key={set.id}
                  set={set}
                  index={i}
                  onUpdate={onCardUpdate}
                />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

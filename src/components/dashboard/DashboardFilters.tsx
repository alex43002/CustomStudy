"use client";

import { Search, Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface DashboardFiltersProps {
  query: string;
  onQueryChange: (q: string) => void;
  favoritesOnly: boolean;
  onFavoritesChange: (on: boolean) => void;
  allTags: { name: string; count: number }[];
  selectedTags: Set<string>;
  onTagToggle: (name: string) => void;
}

/**
 * Sticky filter row above the dashboard grid: search input, "★ Favorites"
 * toggle, one chip per tag in use. Filtering is client-side — the dashboard
 * fits the user's whole library in memory.
 */
export function DashboardFilters({
  query,
  onQueryChange,
  favoritesOnly,
  onFavoritesChange,
  allTags,
  selectedTags,
  onTagToggle,
}: DashboardFiltersProps) {
  return (
    <div className="glass rounded-2xl p-4 space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Search study sets…"
          className="w-full rounded-lg bg-muted/50 border border-white/10 pl-9 pr-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => onFavoritesChange(!favoritesOnly)}
          aria-pressed={favoritesOnly}
          className={cn(
            "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-medium transition-colors cursor-pointer",
            favoritesOnly
              ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
              : "border-amber-500/20 text-amber-400 hover:bg-amber-500/10"
          )}
        >
          <Star
            className={cn(
              "h-3 w-3",
              favoritesOnly ? "fill-amber-400 text-amber-400" : ""
            )}
          />
          Favorites
        </button>

        {allTags.map((tag) => {
          const selected = selectedTags.has(tag.name);
          return (
            <button
              key={tag.name}
              type="button"
              onClick={() => onTagToggle(tag.name)}
              aria-pressed={selected}
              className={cn(
                "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs transition-colors cursor-pointer",
                selected
                  ? "bg-primary/20 text-primary border-primary/40 font-medium"
                  : "border-white/10 text-muted-foreground hover:bg-white/[0.04]"
              )}
            >
              {tag.name}
              <span className="opacity-70 tabular-nums">{tag.count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

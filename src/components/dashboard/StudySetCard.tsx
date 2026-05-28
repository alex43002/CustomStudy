"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { BookOpen, Brain, Clock, Layers, Star, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ProgressRing } from "./ProgressRing";
import { TagEditorDialog } from "./TagEditorDialog";
import { formatRelativeDate, truncate, cn } from "@/lib/utils";
import { toast } from "sonner";
import type { StudySetWithStats } from "@/types";

interface StudySetCardProps {
  set: StudySetWithStats;
  index: number;
  /** Notified when the card's set is patched (favorite or tags) so the parent
   *  can update its in-memory list without re-fetching. */
  onUpdate?: (updated: StudySetWithStats) => void;
}

export function StudySetCard({ set, index, onUpdate }: StudySetCardProps) {
  const proficiencyPct = Math.round(set.avgProficiency * 100);
  const [tagDialogOpen, setTagDialogOpen] = useState(false);
  const [favoriteSaving, setFavoriteSaving] = useState(false);

  const interceptClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const toggleFavorite = async (e: React.MouseEvent) => {
    interceptClick(e);
    if (favoriteSaving) return;
    setFavoriteSaving(true);
    try {
      const res = await fetch(`/api/study-sets/${set.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isFavorite: !set.isFavorite }),
      });
      if (!res.ok) throw new Error("Failed to update favorite");
      const updated = (await res.json()) as StudySetWithStats;
      onUpdate?.(updated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update favorite");
    } finally {
      setFavoriteSaving(false);
    }
  };

  const openTagEditor = (e: React.MouseEvent) => {
    interceptClick(e);
    setTagDialogOpen(true);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.07 }}
      whileHover={{ scale: 1.015, transition: { duration: 0.15 } }}
      className="relative"
    >
      <Link href={`/study-sets/${set.id}`} className="block">
        <div className="glass glass-hover rounded-2xl p-5 h-full cursor-pointer">
          {/* Header */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="flex-1 min-w-0 pr-7">
              <h3 className="font-semibold text-foreground truncate leading-tight">
                {set.name}
              </h3>
              {set.description && (
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                  {truncate(set.description, 80)}
                </p>
              )}
            </div>
            <div className="relative flex-shrink-0">
              <ProgressRing value={set.avgProficiency} size={44} />
              <span className="absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-foreground">
                {proficiencyPct}%
              </span>
            </div>
          </div>

          {/* Tag pills */}
          {set.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-3">
              {set.tags.map((tag) => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="text-[10px] px-2 py-0 border-primary/30 text-primary bg-primary/5"
                >
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {/* Stats row */}
          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-4">
            <span className="flex items-center gap-1">
              <Layers className="h-3 w-3" />
              {set.questionCount} questions
            </span>
            <span className="flex items-center gap-1">
              <BookOpen className="h-3 w-3" />
              {set.topicCount} topics
            </span>
            <span className="flex items-center gap-1">
              <Brain className="h-3 w-3" />
              {set.sessionCount} sessions
            </span>
          </div>

          {/* Weak topics */}
          {set.weakTopics.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-4">
              {set.weakTopics.map((topic) => (
                <Badge
                  key={topic}
                  variant="outline"
                  className="text-[10px] px-2 py-0 border-orange-500/30 text-orange-400 bg-orange-500/5"
                >
                  {truncate(topic, 24)}
                </Badge>
              ))}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {set.lastStudiedAt ? (
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatRelativeDate(set.lastStudiedAt)}
                </span>
              ) : (
                <span className="text-xs text-muted-foreground">Never studied</span>
              )}
              <button
                type="button"
                onClick={openTagEditor}
                className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
              >
                <Tag className="h-3 w-3" />
                {set.tags.length > 0 ? "Edit tags" : "Add tags"}
              </button>
            </div>
            <span className="text-xs font-medium text-primary">Study →</span>
          </div>
        </div>
      </Link>

      {/* Star — overlay positioned outside the Link's natural focus order */}
      <button
        type="button"
        onClick={toggleFavorite}
        aria-label={set.isFavorite ? "Remove from favorites" : "Add to favorites"}
        aria-pressed={set.isFavorite}
        className="absolute top-3.5 right-14 z-10 h-7 w-7 rounded-full flex items-center justify-center hover:bg-white/[0.06] transition-colors cursor-pointer"
      >
        <Star
          className={cn(
            "h-4 w-4 transition-colors",
            set.isFavorite
              ? "fill-amber-400 text-amber-400"
              : "text-muted-foreground"
          )}
        />
      </button>

      <TagEditorDialog
        open={tagDialogOpen}
        onOpenChange={setTagDialogOpen}
        setId={set.id}
        setName={set.name}
        initialTags={set.tags}
        onSaved={(updated) => onUpdate?.(updated)}
      />
    </motion.div>
  );
}

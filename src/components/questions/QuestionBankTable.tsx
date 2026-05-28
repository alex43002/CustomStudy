"use client";

import { motion } from "framer-motion";
import { Star, EyeOff, Eye, Pencil, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Question } from "@/types";

interface QuestionBankTableProps {
  questions: Question[];
  onStar: (q: Question) => void;
  onHide: (q: Question) => void;
  onEdit: (q: Question) => void;
  onDelete: (q: Question) => void;
}

const TYPE_META: Record<string, { label: string; cls: string }> = {
  flashcard: { label: "Flashcard", cls: "text-blue-400 border-blue-500/30 bg-blue-500/5" },
  mcq: { label: "MCQ", cls: "text-violet-400 border-violet-500/30 bg-violet-500/5" },
  freeResponse: {
    label: "Free Response",
    cls: "text-emerald-400 border-emerald-500/30 bg-emerald-500/5",
  },
};

export function QuestionBankTable({
  questions,
  onStar,
  onHide,
  onEdit,
  onDelete,
}: QuestionBankTableProps) {
  if (questions.length === 0) {
    return (
      <div className="glass rounded-2xl p-10 text-center">
        <p className="text-sm text-muted-foreground">No questions match your filters.</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {questions.map((q, i) => {
        const meta = TYPE_META[q.type];
        return (
          <motion.div
            key={q.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: Math.min(i * 0.02, 0.3) }}
            className={cn(
              "glass rounded-xl p-4 flex items-start gap-3",
              q.hidden && "opacity-50"
            )}
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", meta.cls)}>
                  {meta.label}
                </Badge>
                <span className="text-[10px] text-muted-foreground">
                  Difficulty {q.difficulty}
                </span>
                {q.topicName && (
                  <span className="text-[10px] text-muted-foreground">
                    · {q.topicName}
                  </span>
                )}
                {q.hidden && (
                  <span className="text-[10px] text-orange-400">· Hidden</span>
                )}
              </div>
              <p className="text-sm text-foreground leading-snug">{q.front}</p>
              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                {q.back}
              </p>
            </div>

            <div className="flex items-center gap-1 flex-shrink-0">
              <IconButton
                label="Star"
                active={q.starred}
                onClick={() => onStar(q)}
              >
                <Star
                  className={cn("h-3.5 w-3.5", q.starred && "fill-amber-400 text-amber-400")}
                />
              </IconButton>
              <IconButton label="Hide" onClick={() => onHide(q)}>
                {q.hidden ? (
                  <Eye className="h-3.5 w-3.5" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" />
                )}
              </IconButton>
              <IconButton label="Edit" onClick={() => onEdit(q)}>
                <Pencil className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton label="Delete" danger onClick={() => onDelete(q)}>
                <Trash2 className="h-3.5 w-3.5" />
              </IconButton>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

function IconButton({
  children,
  label,
  onClick,
  active,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className={cn(
        "w-7 h-7 rounded-lg flex items-center justify-center transition-colors",
        "text-muted-foreground hover:bg-white/[0.06]",
        active && "text-amber-400",
        danger && "hover:text-red-400 hover:bg-red-500/10"
      )}
    >
      {children}
    </button>
  );
}

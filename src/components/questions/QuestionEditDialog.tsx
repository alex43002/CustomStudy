"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Question, QuestionType } from "@/types";

export interface QuestionFormData {
  type: QuestionType;
  topicId: string | null;
  front: string;
  back: string;
  options: string[];
  difficulty: 1 | 2 | 3 | 4 | 5;
}

interface TopicOption {
  id: string;
  name: string;
}

interface QuestionEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** An existing question to edit; null to create a new one. */
  question: Question | null;
  /** Existing topics of the set — used by the create-mode topic picker. */
  topics: TopicOption[];
  onSubmit: (data: QuestionFormData) => void;
}

const DIFFICULTIES: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];
const TYPE_OPTIONS: { value: QuestionType; label: string }[] = [
  { value: "flashcard", label: "Flashcard" },
  { value: "mcq", label: "Multiple Choice" },
  { value: "freeResponse", label: "Free Response" },
];
const TYPE_LABELS: Record<QuestionType, string> = {
  flashcard: "Flashcard",
  mcq: "Multiple Choice",
  freeResponse: "Free Response",
};

export function QuestionEditDialog({
  open,
  onOpenChange,
  question,
  topics,
  onSubmit,
}: QuestionEditDialogProps) {
  const isEdit = question !== null;

  const [type, setType] = useState<QuestionType>("flashcard");
  const [topicId, setTopicId] = useState<string | null>(null);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [options, setOptions] = useState<string[]>(["", "", "", ""]);
  const [correctIndex, setCorrectIndex] = useState(0);
  const [difficulty, setDifficulty] = useState<1 | 2 | 3 | 4 | 5>(3);

  useEffect(() => {
    if (!open) return;
    if (question) {
      setType(question.type);
      setTopicId(question.topicId);
      setFront(question.front);
      setBack(question.back);
      setOptions(
        question.options.length === 4 ? question.options : ["", "", "", ""]
      );
      setDifficulty(question.difficulty);
      setCorrectIndex(
        question.type === "mcq"
          ? Math.max(0, question.options.findIndex((o) => o === question.back))
          : 0
      );
    } else {
      setType("flashcard");
      setTopicId(null);
      setFront("");
      setBack("");
      setOptions(["", "", "", ""]);
      setCorrectIndex(0);
      setDifficulty(3);
    }
  }, [open, question]);

  const isMcq = type === "mcq";

  const canSave =
    front.trim().length > 0 &&
    (isMcq
      ? options.every((o) => o.trim().length > 0)
      : back.trim().length > 0);

  const handleSubmit = () => {
    onSubmit({
      type,
      topicId,
      front: front.trim(),
      back: isMcq ? options[correctIndex].trim() : back.trim(),
      options: isMcq ? options.map((o) => o.trim()) : [],
      difficulty,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass border-white/10 max-w-lg max-h-[85vh] overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Question" : "Add Question"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? `Editing a ${TYPE_LABELS[type].toLowerCase()} question.`
              : "Manually add a question to this study set."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Type — selectable on create, fixed on edit */}
          {isEdit ? (
            <div className="space-y-1.5">
              <Label>Type</Label>
              <p className="text-sm text-muted-foreground">{TYPE_LABELS[type]}</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label>Type</Label>
              <div className="flex gap-2">
                {TYPE_OPTIONS.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setType(t.value)}
                    className={cn(
                      "flex-1 h-9 rounded-lg text-xs font-medium border transition-all",
                      type === t.value
                        ? "bg-primary/20 border-primary/40 text-primary"
                        : "border-white/10 text-muted-foreground hover:border-white/20"
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Topic — only on create */}
          {!isEdit && (
            <div className="space-y-1.5">
              <Label htmlFor="q-topic">Topic</Label>
              <select
                id="q-topic"
                value={topicId ?? ""}
                onChange={(e) => setTopicId(e.target.value || null)}
                className="w-full h-9 rounded-lg bg-muted/50 border border-white/10 text-sm text-foreground px-2 focus:outline-none focus:ring-1 focus:ring-primary/40"
              >
                <option value="">No topic</option>
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="q-front">Question</Label>
            <Textarea
              id="q-front"
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder={
                type === "flashcard" ? "Term or prompt…" : "The question…"
              }
              className="min-h-[80px] bg-muted/50 border-white/10 resize-none text-sm"
            />
          </div>

          {isMcq ? (
            <div className="space-y-1.5">
              <Label>Options (select the correct answer)</Label>
              {options.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCorrectIndex(i)}
                    className={cn(
                      "w-5 h-5 rounded-full border flex-shrink-0 transition-all",
                      correctIndex === i
                        ? "bg-emerald-500 border-emerald-500"
                        : "border-white/20 hover:border-white/40"
                    )}
                    aria-label={`Mark option ${i + 1} correct`}
                  />
                  <Input
                    value={opt}
                    onChange={(e) => {
                      const next = [...options];
                      next[i] = e.target.value;
                      setOptions(next);
                    }}
                    placeholder={`Option ${i + 1}`}
                    className="bg-muted/50 border-white/10 text-sm h-9"
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="q-back">
                {type === "freeResponse" ? "Model answer" : "Answer"}
              </Label>
              <Textarea
                id="q-back"
                value={back}
                onChange={(e) => setBack(e.target.value)}
                placeholder="The answer…"
                className="min-h-[80px] bg-muted/50 border-white/10 resize-none text-sm"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label>Difficulty</Label>
            <div className="flex gap-2">
              {DIFFICULTIES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={cn(
                    "w-9 h-9 rounded-lg text-sm font-medium transition-all border",
                    difficulty === d
                      ? "bg-primary/20 border-primary/40 text-primary"
                      : "border-white/10 text-muted-foreground hover:border-white/20"
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-xl border-white/10"
          >
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!canSave} className="rounded-xl">
            {isEdit ? "Save Changes" : "Add Question"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

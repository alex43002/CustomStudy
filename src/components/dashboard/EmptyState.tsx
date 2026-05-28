"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Plus, BookOpen, Zap, BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function EmptyState() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="flex flex-col items-center justify-center py-24 px-6 text-center"
    >
      {/* Icon cluster */}
      <div className="relative mb-8">
        <div className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center">
          <BookOpen className="h-9 w-9 text-primary" />
        </div>
        <div className="absolute -top-2 -right-3 w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center">
          <Zap className="h-4 w-4 text-violet-400" />
        </div>
        <div className="absolute -bottom-2 -left-3 w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
          <BarChart3 className="h-3.5 w-3.5 text-emerald-400" />
        </div>
      </div>

      <h2 className="text-2xl font-bold text-foreground mb-3">
        Your study library is empty
      </h2>
      <p className="text-muted-foreground text-sm max-w-sm mb-8 leading-relaxed">
        Create your first study set by pasting text or uploading a PDF.
        Claude will generate flashcards, quizzes, and adaptive practice for you.
      </p>

      <Button asChild size="lg" className="gap-2 rounded-xl">
        <Link href="/study-sets/new">
          <Plus className="h-4 w-4" />
          Create Study Set
        </Link>
      </Button>
    </motion.div>
  );
}

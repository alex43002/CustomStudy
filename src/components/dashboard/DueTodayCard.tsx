import Link from "next/link";
import { CalendarCheck, ChevronRight, Sparkles } from "lucide-react";

interface DueTodayCardProps {
  total: number;
  setCount: number;
}

/**
 * Cross-set "due today" review card on the dashboard. Pulls from the SM-2
 * `next_review` field on every question in every set — when a question has
 * never been reviewed (`next_review = 0`) it's counted as due.
 */
export function DueTodayCard({ total, setCount }: DueTodayCardProps) {
  if (total === 0) {
    return (
      <section className="glass rounded-2xl p-5">
        <div className="flex items-center gap-2">
          <CalendarCheck className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-foreground">Due Today</h2>
        </div>
        <p className="text-sm text-muted-foreground mt-2">
          You&apos;re all caught up today ✓
        </p>
      </section>
    );
  }

  return (
    <section className="glass rounded-2xl p-5 flex items-center justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <CalendarCheck className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-semibold text-foreground">Due Today</h2>
        </div>
        <p className="text-sm text-foreground">
          <span className="font-semibold">{total}</span> question
          {total === 1 ? "" : "s"} due across{" "}
          <span className="font-semibold">{setCount}</span> set
          {setCount === 1 ? "" : "s"}.
        </p>
      </div>
      <Link
        href="/review"
        className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity flex-shrink-0"
      >
        <Sparkles className="h-3.5 w-3.5" />
        Start Daily Review
        <ChevronRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}

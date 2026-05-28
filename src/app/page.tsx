import { Navbar } from "@/components/layout/Navbar";
import { DashboardClient } from "@/components/dashboard/DashboardClient";
import { DueTodayCard } from "@/components/dashboard/DueTodayCard";
import { RecentActivityCard } from "@/components/dashboard/RecentActivityCard";
import { DataCard } from "@/components/dashboard/DataCard";
import { container } from "@/lib/container";

export const dynamic = "force-dynamic";

export default function DashboardPage() {
  const studySets = container.studySetService.getAllSets();
  const tags = container.studySetService.listAllTags();
  const dueSummary = container.questionService.getDueSummary();
  const todayCounts = container.logReaderService.getTodayCounts();
  const recentLogs = container.logReaderService.getRecent(5);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
          {studySets.length > 0 && (
            <DueTodayCard
              total={dueSummary.total}
              setCount={dueSummary.setCount}
            />
          )}

          <DashboardClient initialSets={studySets} initialTags={tags} />

          <RecentActivityCard counts={todayCounts} entries={recentLogs} />
          <DataCard />
        </div>
      </main>
    </div>
  );
}

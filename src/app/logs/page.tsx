import { Navbar } from "@/components/layout/Navbar";
import { LogViewer } from "@/components/logs/LogViewer";
import { container } from "@/lib/container";
import { getLogDir } from "@/lib/logger";

export const dynamic = "force-dynamic";

export default function LogsPage() {
  const dates = container.logReaderService.listDates();
  const logDir = getLogDir();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-5xl mx-auto px-6 py-10 space-y-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              Logs
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Indexed in SQLite for fast filtering — also archived to the dated
              files in <span className="font-mono text-foreground/70">{logDir}</span>.
            </p>
          </div>
          <LogViewer initialDates={dates} logDir={logDir} />
        </div>
      </main>
    </div>
  );
}

import { Navbar } from "@/components/layout/Navbar";
import { CreateWizard } from "@/components/create/CreateWizard";
import { container } from "@/lib/container";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ExpandStudySetPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const set = container.studySetService.getSetWithStats(id);
  if (!set) notFound();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-5xl mx-auto px-6 py-10">
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              Add Material
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Expand <span className="text-foreground">{set.name}</span> with new
              text or PDFs — fresh questions are appended to your existing set.
            </p>
          </div>
          <CreateWizard mode="expand" expandSetId={id} />
        </div>
      </main>
    </div>
  );
}

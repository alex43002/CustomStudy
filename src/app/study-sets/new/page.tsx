import { Navbar } from "@/components/layout/Navbar";
import { CreateWizard } from "@/components/create/CreateWizard";

export default function NewStudySetPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="pt-14">
        <div className="max-w-5xl mx-auto px-6 py-10">
          <div className="mb-8">
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              New Study Set
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Paste text or upload a PDF — Claude will generate your study content.
            </p>
          </div>
          <CreateWizard />
        </div>
      </main>
    </div>
  );
}

import { Suspense } from "react";
import { ArchitectureEditor } from "./architecture-editor";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

async function ArchitectureLoader({ params }: PageProps) {
  const { id } = await params;
  return <ArchitectureEditor projectId={id} />;
}

export default function ArchitecturePage({ params }: PageProps) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-12">
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        }
      >
        <ArchitectureLoader params={params} />
      </Suspense>
    </main>
  );
}

import { Suspense } from "react";
import { ExportReview } from "./export-review";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

async function ExportLoader({ params }: PageProps) {
  const { id } = await params;
  return <ExportReview projectId={id} />;
}

export default function ExportPage({ params }: PageProps) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-12">
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        }
      >
        <ExportLoader params={params} />
      </Suspense>
    </main>
  );
}

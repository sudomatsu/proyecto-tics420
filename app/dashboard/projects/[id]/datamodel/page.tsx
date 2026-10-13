import { Suspense } from "react";
import { DataModelEditor } from "./data-model-editor";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

async function DataModelLoader({ params }: PageProps) {
  const { id } = await params;
  return <DataModelEditor projectId={id} />;
}

export default function DataModelPage({ params }: PageProps) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-12">
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        }
      >
        <DataModelLoader params={params} />
      </Suspense>
    </main>
  );
}

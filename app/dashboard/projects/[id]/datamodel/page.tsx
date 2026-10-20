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
    <main className="flex w-full flex-1 flex-col">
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

import { Suspense } from "react";
import { ApiSpecEditor } from "./api-spec-editor";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

async function ApiSpecLoader({ params }: PageProps) {
  const { id } = await params;
  return <ApiSpecEditor projectId={id} />;
}

export default function ApiSpecPage({ params }: PageProps) {
  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-6 py-12">
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        }
      >
        <ApiSpecLoader params={params} />
      </Suspense>
    </main>
  );
}

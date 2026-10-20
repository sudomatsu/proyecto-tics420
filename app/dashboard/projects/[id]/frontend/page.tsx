import { Suspense } from "react";
import { FrontendEditor } from "./frontend-editor";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

async function FrontendLoader({ params }: PageProps) {
  const { id } = await params;
  return <FrontendEditor projectId={id} />;
}

export default function FrontendPage({ params }: PageProps) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-12">
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        }
      >
        <FrontendLoader params={params} />
      </Suspense>
    </main>
  );
}

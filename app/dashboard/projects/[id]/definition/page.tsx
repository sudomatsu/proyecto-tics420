import { Suspense } from "react";
import { DefinitionWizard } from "./definition-wizard";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

async function DefinitionLoader({ params }: PageProps) {
  const { id } = await params;
  return <DefinitionWizard projectId={id} />;
}

export default function DefinitionPage({ params }: PageProps) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 py-12">
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        }
      >
        <DefinitionLoader params={params} />
      </Suspense>
    </main>
  );
}

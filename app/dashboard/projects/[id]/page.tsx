import { Suspense } from "react";
import { ProjectDetail } from "./project-detail";

export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
};

async function ProjectDetailLoader({ params }: PageProps) {
  const { id } = await params;
  return <ProjectDetail projectId={id} />;
}

export default function ProjectPage({ params }: PageProps) {
  return (
    <main className="flex w-full flex-1 flex-col">
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        }
      >
        <ProjectDetailLoader params={params} />
      </Suspense>
    </main>
  );
}

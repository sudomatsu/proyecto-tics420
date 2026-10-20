import { Suspense } from "react";
import { PipelineNav } from "@/app/components/ui/pipeline-nav";

type LayoutProps = {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
};

async function ProjectPipelineNav({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PipelineNav projectId={id} />;
}

export default function ProjectLayout({ children, params }: LayoutProps) {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-8 sm:px-6 lg:py-10">
      <Suspense
        fallback={
          <div className="mb-6 h-28 animate-pulse rounded-2xl bg-teal-50/80" />
        }
      >
        <div className="mb-7">
          <ProjectPipelineNav params={params} />
        </div>
      </Suspense>
      <div className="animate-fade-up" style={{ animationDelay: "0.06s" }}>
        {children}
      </div>
    </div>
  );
}

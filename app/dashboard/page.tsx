import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { IdeatorLogo } from "@/app/components/ui/ideator-logo";
import { ProjectsPanel } from "./projects-panel";

async function DashboardIntro() {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const name =
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.username ||
    "Usuario";

  return (
    <header className="animate-hero-rise relative overflow-hidden rounded-3xl border border-teal-100/80 bg-gradient-to-br from-white via-teal-50/40 to-cyan-50/30 px-6 py-8 shadow-[0_8px_30px_-16px_rgba(15,118,110,0.25)] sm:px-8">
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage:
            "radial-gradient(rgba(13,148,136,0.12) 1px, transparent 1px)",
          backgroundSize: "22px 22px",
        }}
        aria-hidden
      />
      <div className="relative flex flex-wrap items-start justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">
            Área privada
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Hola, {name}
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
            Crea proyectos, acepta invitaciones y avanza el pipeline hasta el
            export Markdown.
          </p>
        </div>
        <IdeatorLogo size="lg" className="opacity-90" />
      </div>
    </header>
  );
}

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10 sm:py-12">
      <Suspense
        fallback={
          <div className="h-36 animate-pulse rounded-3xl bg-teal-50/80" />
        }
      >
        <DashboardIntro />
      </Suspense>
      <Suspense
        fallback={
          <div className="h-48 animate-pulse rounded-2xl bg-teal-50/80" />
        }
      >
        <ProjectsPanel />
      </Suspense>
    </main>
  );
}

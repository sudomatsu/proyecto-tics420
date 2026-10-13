import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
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
    <div>
      <p className="text-sm font-medium uppercase tracking-wide text-teal-700 dark:text-teal-400">
        Área privada
      </p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
        Hola, {name}
      </h1>
      <p className="mt-3 max-w-xl text-zinc-600 dark:text-zinc-400">
        Gestiona proyectos privados, invitaciones y la colaboración segura de
        Ideator.
      </p>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12">
      <Suspense
        fallback={
          <div className="h-20 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
        }
      >
        <DashboardIntro />
      </Suspense>
      <Suspense
        fallback={
          <div className="h-40 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        }
      >
        <ProjectsPanel />
      </Suspense>
    </main>
  );
}

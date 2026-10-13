import { currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";

async function DashboardContent() {
  const user = await currentUser();

  if (!user) {
    redirect("/sign-in");
  }

  const email = user.primaryEmailAddress?.emailAddress ?? "sin email";
  const name =
    [user.firstName, user.lastName].filter(Boolean).join(" ") ||
    user.username ||
    "Usuario";

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-12">
      <div>
        <p className="text-sm font-medium uppercase tracking-wide text-teal-700 dark:text-teal-400">
          Área privada
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Hola, {name}
        </h1>
        <p className="mt-3 max-w-xl text-zinc-600 dark:text-zinc-400">
          Estás autenticado en Ideator. Desde aquí se construirán los proyectos
          colaborativos en los próximos sprints.
        </p>
      </div>

      <dl className="grid gap-4 rounded-2xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-950">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            User ID
          </dt>
          <dd className="mt-1 font-mono text-sm text-zinc-900 dark:text-zinc-100">
            {user.id}
          </dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-zinc-500">
            Email
          </dt>
          <dd className="mt-1 text-sm text-zinc-900 dark:text-zinc-100">
            {email}
          </dd>
        </div>
      </dl>

      <p className="text-sm text-zinc-500">
        Usa el menú de usuario (arriba a la derecha) para gestionar passkeys,
        cerrar sesión o conectar proveedores.
      </p>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-6 py-12">
          <div className="h-8 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-40 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
        </main>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}

import { Show } from "@clerk/nextjs";
import Link from "next/link";

export default function Home() {
  return (
    <div className="relative flex flex-1 flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(13,148,136,0.18),_transparent_55%),linear-gradient(160deg,#f8fafc_0%,#ecfeff_45%,#f1f5f9_100%)] dark:bg-[radial-gradient(ellipse_at_top,_rgba(45,212,191,0.12),_transparent_55%),linear-gradient(160deg,#09090b_0%,#0f172a_50%,#09090b_100%)]"
      />
      <main className="relative mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-8 px-6 py-20">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-700 dark:text-teal-400">
          Ideator
        </p>
        <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl dark:text-zinc-50">
          De una idea informal a una especificación lista para construir.
        </h1>
        <p className="max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
          Ideator acompaña a tu equipo en la definición progresiva de un
          producto: preguntas, alcance, datos, API, interfaz y arquitectura.
        </p>
        <div className="flex flex-wrap gap-3">
          <Show when="signed-out">
            <Link
              href="/sign-in"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-teal-700 px-6 text-sm font-semibold text-white transition hover:bg-teal-600"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/sign-up"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-zinc-300 bg-white/70 px-6 text-sm font-semibold text-zinc-900 backdrop-blur transition hover:bg-white dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-50 dark:hover:bg-zinc-900"
            >
              Crear cuenta
            </Link>
          </Show>
          <Show when="signed-in">
            <Link
              href="/dashboard"
              className="inline-flex h-12 items-center justify-center rounded-xl bg-teal-700 px-6 text-sm font-semibold text-white transition hover:bg-teal-600"
            >
              Ir al dashboard
            </Link>
          </Show>
        </div>
      </main>
    </div>
  );
}

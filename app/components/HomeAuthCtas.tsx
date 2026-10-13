"use client";

import { Show } from "@clerk/nextjs";
import Link from "next/link";

export function HomeAuthCtas() {
  return (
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
  );
}

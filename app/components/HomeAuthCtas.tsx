"use client";

import { Show } from "@clerk/nextjs";
import { ArrowRight, LogIn, UserPlus } from "lucide-react";
import Link from "next/link";

export function HomeAuthCtas() {
  return (
    <div className="flex flex-wrap gap-3">
      <Show when="signed-out">
        <Link
          href="/sign-in"
          className="ui-focus inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-7 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-teal-800"
        >
          <LogIn className="h-4 w-4" aria-hidden />
          Iniciar sesión
        </Link>
        <Link
          href="/sign-up"
          className="ui-focus inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-teal-200/80 bg-white/80 px-7 text-sm font-semibold text-slate-800 backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:border-teal-300 hover:bg-white"
        >
          <UserPlus className="h-4 w-4" aria-hidden />
          Crear cuenta
        </Link>
      </Show>
      <Show when="signed-in">
        <Link
          href="/dashboard"
          className="ui-focus inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-teal-700 px-7 text-sm font-semibold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-teal-800"
        >
          Ir al dashboard
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </Show>
    </div>
  );
}

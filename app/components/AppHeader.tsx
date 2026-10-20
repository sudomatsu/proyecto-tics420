"use client";

import { Show, UserButton } from "@clerk/nextjs";
import { LayoutDashboard } from "lucide-react";
import Link from "next/link";
import { IdeatorLogo } from "./ui/ideator-logo";
import { PoweredByClaude } from "./ui/powered-by-claude";

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 flex items-center justify-between gap-4 border-b border-teal-100/80 bg-white/85 px-6 py-3.5 shadow-[0_1px_0_rgba(15,118,110,0.04),0_8px_24px_-18px_rgba(15,118,110,0.2)] backdrop-blur-md">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/"
          className="ui-focus group flex items-center gap-2.5 transition"
        >
          <IdeatorLogo size="md" withWordmark />
        </Link>
        <PoweredByClaude className="hidden sm:inline-flex" />
      </div>
      <nav className="flex items-center gap-2">
        <Show when="signed-out">
          <Link
            href="/sign-in"
            className="ui-focus rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            Iniciar sesión
          </Link>
          <Link
            href="/sign-up"
            className="ui-focus rounded-xl bg-teal-600 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
          >
            Crear cuenta
          </Link>
        </Show>
        <Show when="signed-in">
          <Link
            href="/dashboard"
            className="ui-focus inline-flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <LayoutDashboard className="h-4 w-4" aria-hidden />
            Dashboard
          </Link>
          <UserButton
            appearance={{
              elements: {
                avatarBox: "h-9 w-9",
              },
            }}
          />
        </Show>
      </nav>
    </header>
  );
}

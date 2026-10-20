import { Suspense } from "react";
import { IdeatorLogo } from "@/app/components/ui/ideator-logo";
import { SignUpForm } from "./sign-up-form";

export default function SignUpPage() {
  return (
    <main className="flex flex-1 items-center justify-center bg-[radial-gradient(ellipse_at_top,_rgba(13,148,136,0.12),_transparent_50%)] px-4 py-12">
      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <div className="flex flex-col items-center text-center">
          <IdeatorLogo size="lg" withWordmark className="mb-4" />
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Crear cuenta
          </h1>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Regístrate con email o Google para empezar.
          </p>
        </div>
        <Suspense
          fallback={
            <div className="h-[480px] w-full max-w-sm animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
          }
        >
          <SignUpForm />
        </Suspense>
      </div>
    </main>
  );
}

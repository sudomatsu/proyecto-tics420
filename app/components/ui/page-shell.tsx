import Link from "next/link";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";
import { PipelineNav } from "./pipeline-nav";
import { StatusBadge } from "./status-badge";

export function PageShell({
  children,
  title,
  description,
  icon: Icon,
  backHref,
  backLabel = "Volver",
  status,
  statusLabel,
  projectId,
  actions,
}: {
  children: ReactNode;
  title: string;
  description?: string;
  icon?: LucideIcon;
  backHref?: string;
  backLabel?: string;
  status?: string;
  statusLabel?: string;
  projectId?: string;
  actions?: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-6 py-10">
      {projectId ? <PipelineNav projectId={projectId} /> : null}

      <header className="animate-fade-up flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          {backHref ? (
            <Link
              href={backHref}
              className="ui-focus mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 transition hover:text-teal-800"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {backLabel}
            </Link>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            {Icon ? (
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-100 to-cyan-50 text-teal-800 ring-1 ring-teal-100">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
            ) : null}
            <div>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900">
                {title}
              </h1>
              {description ? (
                <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">
                  {description}
                </p>
              ) : null}
            </div>
          </div>
          {status ? (
            <div className="mt-3">
              <StatusBadge status={status} label={statusLabel} />
            </div>
          ) : null}
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        ) : null}
      </header>

      <div className="animate-fade-up" style={{ animationDelay: "0.08s" }}>
        {children}
      </div>
    </main>
  );
}

export function Panel({
  children,
  title,
  description,
  icon: Icon,
  className = "",
}: {
  children: ReactNode;
  title?: string;
  description?: string;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <section
      className={`rounded-2xl border border-teal-100/80 bg-white/90 p-5 shadow-[0_1px_2px_rgba(15,118,110,0.04),0_8px_24px_-12px_rgba(15,118,110,0.12)] backdrop-blur-sm ${className}`}
    >
      {title ? (
        <div className="mb-4 flex items-start gap-3 border-b border-teal-50 pb-4">
          {Icon ? (
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-50 to-cyan-50 text-teal-700 ring-1 ring-teal-100">
              <Icon className="h-4 w-4" aria-hidden />
            </span>
          ) : null}
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight text-slate-900">
              {title}
            </h2>
            {description ? (
              <p className="mt-0.5 text-sm text-slate-600">{description}</p>
            ) : null}
          </div>
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function PrimaryButton({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`ui-focus inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition duration-200 hover:-translate-y-0.5 hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:translate-y-0 ${className}`}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`ui-focus inline-flex items-center justify-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition duration-200 hover:border-teal-300 hover:bg-teal-50/50 disabled:cursor-not-allowed disabled:opacity-55 ${className}`}
    >
      {children}
    </button>
  );
}

export function FieldInput({
  className = "",
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`ui-focus w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition hover:border-teal-200 focus:border-teal-400 disabled:opacity-60 ${className}`}
    />
  );
}

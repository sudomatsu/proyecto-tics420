import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { StatusBadge } from "./status-badge";

export function StageHeader({
  projectId,
  title,
  description,
  status,
  statusLabel,
  icon: Icon,
  actions,
}: {
  projectId: string;
  title: string;
  description?: string;
  status?: string;
  statusLabel?: string;
  icon?: LucideIcon;
  actions?: ReactNode;
}) {
  return (
    <div className="animate-fade-up overflow-hidden rounded-2xl border border-teal-100/80 bg-gradient-to-br from-white via-white to-teal-50/40 p-5 shadow-[0_8px_28px_-18px_rgba(15,118,110,0.2)] sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href={`/dashboard/projects/${projectId}`}
            className="ui-focus mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 transition hover:text-teal-800"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Volver al proyecto
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            {Icon ? (
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-100 to-cyan-50 text-teal-800 ring-1 ring-teal-100">
                <Icon className="h-5 w-5" aria-hidden />
              </span>
            ) : null}
            <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900">
              {title}
            </h1>
            {status ? (
              <StatusBadge status={status} label={statusLabel} />
            ) : null}
          </div>
          {description ? (
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              {description}
            </p>
          ) : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}

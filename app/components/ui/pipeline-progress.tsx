"use client";

import {
  Boxes,
  CheckCheck,
  ChevronRight,
  Circle,
  CircleCheck,
  CircleDashed,
  Database,
  FileDown,
  LayoutTemplate,
  Network,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { withLoading } from "@/lib/swal";

type StageRow = {
  id: string;
  label: string;
  href: string;
  status: string | null;
  ready: boolean;
};

const STAGE_META: Record<
  string,
  { icon: LucideIcon; step: number; hint: string }
> = {
  definition: {
    icon: Sparkles,
    step: 1,
    hint: "Listo cuando está READY",
  },
  datamodel: {
    icon: Database,
    step: 2,
    hint: "Listo cuando está APPROVED",
  },
  apispec: {
    icon: Network,
    step: 3,
    hint: "Listo cuando está APPROVED",
  },
  frontend: {
    icon: LayoutTemplate,
    step: 4,
    hint: "Listo cuando está APPROVED",
  },
  architecture: {
    icon: Boxes,
    step: 5,
    hint: "Listo cuando está APPROVED",
  },
  consistency: {
    icon: CheckCheck,
    step: 6,
    hint: "Listo cuando está PASSED",
  },
  export: {
    icon: FileDown,
    step: 7,
    hint: "Listo cuando se generó el Markdown",
  },
};

function statusKind(stage: StageRow): "done" | "current" | "pending" | "draft" {
  if (stage.ready) return "done";
  if (stage.status && stage.status !== "EMPTY") return "draft";
  return "pending";
}

export function PipelineProgress({ projectId }: { projectId: string }) {
  const [stages, setStages] = useState<StageRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      await withLoading(
        {
          title: "Cargando avance",
          text: "Sincronizando etapas del pipeline…",
        },
        async () => {
          const res = await fetch(`/api/projects/${projectId}/export`);
          const body = await res.json();
          if (!res.ok) {
            setStages([]);
            return;
          }

          const base = (body.stages as StageRow[]) ?? [];
          const exportReady =
            body.exportArtifact?.status === "GENERATED" &&
            Boolean(body.exportArtifact?.hasSpecification) &&
            Boolean(body.exportArtifact?.hasArchitecture);

          setStages([
            ...base,
            {
              id: "export",
              label: "Export",
              href: `/dashboard/projects/${projectId}/export`,
              status: body.exportArtifact?.status ?? null,
              ready: Boolean(exportReady),
            },
          ]);
        },
      );
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  const currentIndex = useMemo(() => {
    const idx = stages.findIndex((s) => !s.ready);
    return idx === -1 ? stages.length : idx;
  }, [stages]);

  const doneCount = stages.filter((s) => s.ready).length;
  const progress =
    stages.length === 0 ? 0 : Math.round((doneCount / stages.length) * 100);

  if (loading) {
    return (
      <div className="h-40 animate-pulse rounded-2xl border border-teal-100 bg-teal-50/50" />
    );
  }

  if (stages.length === 0) {
    return null;
  }

  return (
    <section className="animate-fade-up overflow-hidden rounded-2xl border border-teal-100/80 bg-white/95 p-5 shadow-[0_8px_28px_-16px_rgba(15,118,110,0.18)] backdrop-blur-sm sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
            Pipeline
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 sm:text-2xl">
            Progreso del proyecto
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Sigue el orden: cada etapa desbloquea la siguiente.
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-3xl font-semibold tabular-nums text-teal-700">
            {doneCount}/{stages.length}
          </p>
          <p className="text-xs font-medium text-slate-500">{progress}% completado</p>
        </div>
      </div>

      <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className="h-full rounded-full bg-gradient-to-r from-teal-500 via-teal-400 to-emerald-400 transition-all duration-700"
          style={{ width: `${progress}%` }}
        />
      </div>

      <ol className="animate-stagger mt-5 flex flex-col gap-2">
        {stages.map((stage, index) => {
          const meta = STAGE_META[stage.id] ?? {
            icon: Circle,
            step: index + 1,
            hint: "",
          };
          const Icon = meta.icon;
          const kind =
            statusKind(stage) === "done"
              ? "done"
              : index === currentIndex
                ? "current"
                : statusKind(stage);
          const locked = !stage.ready && index > currentIndex;

          return (
            <li key={stage.id}>
              <Link
                href={stage.href}
                className={`ui-focus group flex items-center gap-3 rounded-xl border px-3 py-3 transition duration-200 ${
                  kind === "done"
                    ? "border-emerald-200 bg-emerald-50/70 hover:border-emerald-300"
                    : kind === "current"
                      ? "border-teal-300 bg-teal-50 shadow-sm hover:border-teal-400"
                      : kind === "draft"
                        ? "border-amber-200 bg-amber-50/60 hover:border-amber-300"
                        : "border-slate-200 bg-slate-50/80 hover:border-slate-300"
                } ${locked ? "opacity-75" : ""}`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                    kind === "done"
                      ? "bg-emerald-600 text-white"
                      : kind === "current"
                        ? "bg-teal-600 text-white"
                        : kind === "draft"
                          ? "bg-amber-500 text-white"
                          : "bg-white text-slate-500 ring-1 ring-slate-200"
                  }`}
                >
                  {kind === "done" ? (
                    <CircleCheck className="h-5 w-5" aria-hidden />
                  ) : kind === "pending" && locked ? (
                    <CircleDashed className="h-5 w-5" aria-hidden />
                  ) : (
                    <Icon className="h-5 w-5" aria-hidden />
                  )}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                      Paso {meta.step}
                    </span>
                    <p className="font-semibold text-slate-900">{stage.label}</p>
                    <StatusPill kind={kind} status={stage.status} locked={locked} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {kind === "current"
                      ? "Tu siguiente paso: haz clic para continuar"
                      : kind === "done"
                        ? "Completado"
                        : kind === "draft"
                          ? `En curso · ${stage.status}`
                          : locked
                            ? "Pendiente — completa la etapa anterior primero"
                            : meta.hint}
                  </p>
                </div>

                <ChevronRight
                  className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-700"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function StatusPill({
  kind,
  status,
  locked,
}: {
  kind: "done" | "current" | "pending" | "draft";
  status: string | null;
  locked: boolean;
}) {
  if (kind === "done") {
    return (
      <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
        Completado
      </span>
    );
  }
  if (kind === "current") {
    return (
      <span className="rounded-md bg-teal-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-800">
        Siguiente
      </span>
    );
  }
  if (kind === "draft") {
    return (
      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-900">
        {status ?? "Borrador"}
      </span>
    );
  }
  return (
    <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
      {locked ? "Bloqueado" : "Pendiente"}
    </span>
  );
}

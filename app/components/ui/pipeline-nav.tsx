"use client";

import {
  Boxes,
  Check,
  CheckCheck,
  Database,
  FileDown,
  LayoutTemplate,
  Network,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { withLoading } from "@/lib/swal";

const STAGES: {
  slug: string;
  label: string;
  icon: LucideIcon;
}[] = [
  { slug: "definition", label: "Definición", icon: Sparkles },
  { slug: "datamodel", label: "Datos", icon: Database },
  { slug: "apispec", label: "API", icon: Network },
  { slug: "frontend", label: "Frontend", icon: LayoutTemplate },
  { slug: "architecture", label: "Arquitectura", icon: Boxes },
  { slug: "consistency", label: "Consistencia", icon: CheckCheck },
  { slug: "export", label: "Export", icon: FileDown },
];

type StageState = {
  status: string | null;
  ready: boolean;
};

export function PipelineNav({ projectId }: { projectId: string }) {
  const pathname = usePathname();
  const base = `/dashboard/projects/${projectId}`;
  const [mounted, setMounted] = useState(false);
  const [statesReady, setStatesReady] = useState(false);
  const [states, setStates] = useState<Record<string, StageState>>({});

  const load = useCallback(async () => {
    setStatesReady(false);
    try {
      await withLoading(
        {
          title: "Cargando pipeline",
          text: "Sincronizando el estado de cada etapa…",
        },
        async () => {
          const res = await fetch(`/api/projects/${projectId}/export`);
          const body = await res.json();
          if (!res.ok) return;

          const next: Record<string, StageState> = {};
          for (const stage of body.stages ?? []) {
            next[stage.id] = {
              status: stage.status ?? null,
              ready: Boolean(stage.ready),
            };
          }
          next.export = {
            status: body.exportArtifact?.status ?? null,
            ready: Boolean(
              body.exportArtifact?.status === "GENERATED" &&
                body.exportArtifact?.hasSpecification &&
                body.exportArtifact?.hasArchitecture,
            ),
          };
          setStates(next);
        },
      );
    } catch {
      // nav usable sin estados
    } finally {
      setStatesReady(true);
    }
  }, [projectId]);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    void load();
  }, [mounted, load, pathname]);

  const statusKnown = mounted && statesReady;

  const currentIndex = useMemo(() => {
    if (!statusKnown) return -1;
    const idx = STAGES.findIndex((s) => !states[s.slug]?.ready);
    return idx === -1 ? STAGES.length : idx;
  }, [statusKnown, states]);

  const doneCount = useMemo(
    () => STAGES.filter((s) => states[s.slug]?.ready).length,
    [states],
  );

  return (
    <nav
      aria-label="Etapas del pipeline"
      className="animate-fade-up overflow-hidden rounded-2xl border border-teal-100/80 bg-white/95 shadow-[0_8px_28px_-16px_rgba(15,118,110,0.22)] backdrop-blur-sm"
    >
      <div className="flex items-center justify-between gap-3 border-b border-teal-50 bg-gradient-to-r from-teal-50/80 to-white px-4 py-2.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-teal-700">
          Pipeline del proyecto
        </p>
        {statusKnown ? (
          <p className="text-xs font-medium tabular-nums text-slate-500">
            {doneCount}/{STAGES.length} listas
          </p>
        ) : (
          <p className="text-xs font-medium text-slate-400">Cargando…</p>
        )}
      </div>
      <ol className="grid grid-cols-2 gap-1.5 p-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        {STAGES.map((stage, index) => {
          const href = `${base}/${stage.slug}`;
          const active =
            pathname === href || Boolean(pathname?.startsWith(`${href}/`));
          const state = statusKnown ? states[stage.slug] : undefined;
          const ready = Boolean(state?.ready);
          const isCurrent = statusKnown && !ready && index === currentIndex;
          const hasDraft = Boolean(state?.status) && !ready;
          const Icon = stage.icon;

          let tone: "active" | "done" | "current" | "draft" | "pending" =
            "pending";
          if (active) tone = "active";
          else if (!statusKnown) tone = "pending";
          else if (ready) tone = "done";
          else if (isCurrent) tone = "current";
          else if (hasDraft) tone = "draft";

          const statusLabel = !statusKnown
            ? "…"
            : ready
              ? "Listo"
              : isCurrent
                ? "Siguiente"
                : hasDraft
                  ? state?.status ?? "Draft"
                  : "Pendiente";

          const title = !statusKnown
            ? `${stage.label}: cargando estado`
            : ready
              ? `${stage.label}: completado (${state?.status ?? "OK"})`
              : isCurrent
                ? `${stage.label}: siguiente paso`
                : hasDraft
                  ? `${stage.label}: ${state?.status}`
                  : `${stage.label}: pendiente`;

          return (
            <li key={stage.slug} className="min-w-0">
              <Link
                href={href}
                title={title}
                className={`ui-focus group flex h-full flex-col gap-2 rounded-xl px-3 py-3 transition duration-200 ${
                  tone === "active"
                    ? "bg-teal-700 text-white shadow-sm"
                    : tone === "done"
                      ? "bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                      : tone === "current"
                        ? "bg-teal-50 text-teal-900 ring-1 ring-teal-300 hover:bg-teal-100"
                        : tone === "draft"
                          ? "bg-amber-50 text-amber-950 hover:bg-amber-100"
                          : "bg-slate-50/80 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      tone === "active"
                        ? "bg-white/20"
                        : tone === "done"
                          ? "bg-emerald-600 text-white"
                          : tone === "current"
                            ? "bg-teal-600 text-white"
                            : tone === "draft"
                              ? "bg-amber-500 text-white"
                              : "bg-white text-slate-500 ring-1 ring-slate-200"
                    }`}
                  >
                    {ready && !active ? (
                      <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden />
                    ) : (
                      <Icon className="h-4 w-4" aria-hidden />
                    )}
                    {!ready && isCurrent && !active ? (
                      <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-teal-400 ring-2 ring-white" />
                    ) : null}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                      tone === "active"
                        ? "bg-white/20 text-white"
                        : tone === "done"
                          ? "bg-emerald-200/80 text-emerald-900"
                          : tone === "current"
                            ? "bg-teal-200/80 text-teal-900"
                            : tone === "draft"
                              ? "bg-amber-200/80 text-amber-950"
                              : "bg-slate-200/80 text-slate-600"
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wide opacity-70">
                    Paso {index + 1}
                  </p>
                  <p className="truncate text-sm font-semibold leading-tight">
                    {stage.label}
                  </p>
                </div>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileDown,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Panel, PrimaryButton } from "@/app/components/ui/page-shell";
import { StageHeader } from "@/app/components/ui/stage-header";
import { StatusBadge } from "@/app/components/ui/status-badge";
import type { ExportReviewPayload } from "@/lib/export/service";
import { alertError, toastError, toastSuccess, withLoading } from "@/lib/swal";

export function ExportReview({ projectId }: { projectId: string }) {
  const [payload, setPayload] = useState<ExportReviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      await withLoading(
        {
          title: "Cargando exportación",
          text: "Revisando gate del pipeline y artefactos…",
        },
        async () => {
          const res = await fetch(`/api/projects/${projectId}/export`);
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? "No se pudo cargar la revisión");
          }
          setPayload(body as ExportReviewPayload);
        },
      );
      setLoadError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido";
      setLoadError(message);
      await alertError("Error al cargar exportación", message);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  async function onGenerate() {
    if (generating) return;
    setGenerating(true);
    try {
      await withLoading(
        {
          title: "Generando export Markdown",
          text: "Consolidando el pipeline y armando los documentos…",
        },
        async () => {
          const res = await fetch(
            `/api/projects/${projectId}/export/generate`,
            { method: "POST" },
          );
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? "No se pudo generar");
          }
          setPayload(body as ExportReviewPayload);
        },
      );
      await toastSuccess("Markdown generados");
    } catch (err) {
      await toastError(
        err instanceof Error ? err.message : "No se pudo generar",
      );
    } finally {
      setGenerating(false);
    }
  }

  if (loading) {
    return (
      <div className="h-48 animate-pulse rounded-2xl bg-teal-50" />
    );
  }

  if (!payload) {
    return (
      <p className="text-sm text-red-700">
        {loadError ?? "Revisión no disponible"}
      </p>
    );
  }

  const canDownload =
    payload.gate.canExport &&
    payload.exportArtifact?.status === "GENERATED" &&
    payload.exportArtifact.hasSpecification &&
    payload.exportArtifact.hasArchitecture;

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        projectId={projectId}
        title="Revisión y exportación"
        description="Consolida el pipeline, aplica el gate de validez y descarga Markdown autocontenidos."
        icon={FileDown}
        status={payload.exportArtifact?.status ?? "EMPTY"}
        statusLabel={payload.exportArtifact?.status ?? "Sin generar"}
      />

      <Panel title="Estado por etapa" icon={ShieldCheck}>
        <ul className="animate-stagger divide-y divide-slate-200 rounded-xl border border-slate-200">
          {payload.stages.map((stage) => (
            <li
              key={stage.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
            >
              <div>
                <Link
                  href={stage.href}
                  className="font-semibold text-teal-700 hover:underline"
                >
                  {stage.label}
                </Link>
                <p className="text-xs text-slate-500">
                  {stage.status ?? "sin datos"}
                </p>
              </div>
              <StatusBadge
                status={stage.ready ? "READY" : "BLOCKED"}
                label={stage.ready ? "OK" : "Pendiente"}
              />
            </li>
          ))}
        </ul>
        {payload.consistencySummary ? (
          <p className="mt-3 text-xs text-slate-500">
            {payload.consistencySummary}
          </p>
        ) : null}
      </Panel>

      <Panel title="Gate de exportación" icon={CheckCircle2}>
        {payload.gate.canExport ? (
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
            <p>
              Proyecto válido. Puedes generar y descargar los Markdown
              definitivos.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div>
                <p className="font-semibold">Exportación bloqueada</p>
                <ul className="mt-2 list-inside list-disc space-y-1">
                  {payload.gate.blockers.map((blocker) => (
                    <li key={`${blocker.stage}-${blocker.message}`}>
                      {blocker.message}{" "}
                      <Link
                        href={blocker.href}
                        className="font-semibold underline"
                      >
                        Ir a {blocker.stage}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Markdown" icon={Download}>
        <div className="flex flex-wrap gap-3">
          <PrimaryButton
            type="button"
            disabled={generating || !payload.gate.canExport}
            onClick={() => void onGenerate()}
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generando…
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4" />
                {payload.exportArtifact?.status === "GENERATED"
                  ? "Regenerar Markdown"
                  : "Generar Markdown"}
              </>
            )}
          </PrimaryButton>
          <a
            href={`/api/projects/${projectId}/export/specification`}
            className={
              canDownload
                ? "ui-focus inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-teal-50"
                : "pointer-events-none inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-500 opacity-50"
            }
          >
            <Download className="h-4 w-4" />
            especificación.md
          </a>
          <a
            href={`/api/projects/${projectId}/export/architecture`}
            className={
              canDownload
                ? "ui-focus inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold transition hover:bg-teal-50"
                : "pointer-events-none inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-500 opacity-50"
            }
          >
            <Download className="h-4 w-4" />
            arquitectura.md
          </a>
        </div>
        {payload.exportArtifact?.status === "GENERATED" ? (
          <p className="mt-3 text-xs text-slate-500">
            Última generación: versión {payload.exportArtifact.version}
            {payload.exportArtifact.generatedAt
              ? ` · ${new Date(payload.exportArtifact.generatedAt).toLocaleString()}`
              : ""}
          </p>
        ) : null}
      </Panel>
    </div>
  );
}

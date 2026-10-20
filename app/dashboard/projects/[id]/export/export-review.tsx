"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { ExportReviewPayload } from "@/lib/export/service";
import { alertError, toastError, toastSuccess } from "@/lib/swal";

export function ExportReview({ projectId }: { projectId: string }) {
  const [payload, setPayload] = useState<ExportReviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/export`);
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "No se pudo cargar la revisión");
      }
      setPayload(body as ExportReviewPayload);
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
      const res = await fetch(`/api/projects/${projectId}/export/generate`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo generar");
        return;
      }
      setPayload(body as ExportReviewPayload);
      await toastSuccess("Markdown generados");
    } finally {
      setGenerating(false);
    }
  }

  if (loading) {
    return (
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
    );
  }

  if (!payload) {
    return (
      <p className="text-sm text-red-600">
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
    <div className="flex flex-col gap-8">
      <div>
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
        >
          ← Volver al proyecto
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Revisión y exportación
        </h1>
        <p className="mt-2 text-sm text-zinc-500">
          Consolida el estado del pipeline, aplica el gate de validez y descarga
          Markdown autocontenidos de Especificación y Arquitectura.
        </p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Estado por etapa</h2>
        <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {payload.stages.map((stage) => (
            <li
              key={stage.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
            >
              <div>
                <Link
                  href={stage.href}
                  className="font-medium text-teal-700 hover:underline dark:text-teal-400"
                >
                  {stage.label}
                </Link>
                <p className="text-xs text-zinc-500">
                  {stage.status ?? "sin datos"}
                </p>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  stage.ready
                    ? "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200"
                    : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100"
                }`}
              >
                {stage.ready ? "OK" : "Pendiente"}
              </span>
            </li>
          ))}
        </ul>
        {payload.consistencySummary && (
          <p className="text-xs text-zinc-500">{payload.consistencySummary}</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Gate de exportación</h2>
        {payload.gate.canExport ? (
          <div className="rounded-xl border border-teal-300 bg-teal-50 px-4 py-3 text-sm text-teal-900 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-100">
            Proyecto válido. Puedes generar y descargar los Markdown definitivos.
          </div>
        ) : (
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
            <p className="font-semibold">Exportación bloqueada</p>
            <ul className="mt-2 list-inside list-disc space-y-1">
              {payload.gate.blockers.map((blocker) => (
                <li key={`${blocker.stage}-${blocker.message}`}>
                  {blocker.message}{" "}
                  <Link href={blocker.href} className="font-semibold underline">
                    Ir a {blocker.stage}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Markdown</h2>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={generating || !payload.gate.canExport}
            onClick={() => void onGenerate()}
            className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {generating
              ? "Generando…"
              : payload.exportArtifact?.status === "GENERATED"
                ? "Regenerar Markdown"
                : "Generar Markdown"}
          </button>
          <a
            href={`/api/projects/${projectId}/export/specification`}
            className={`rounded-xl border px-4 py-2 text-sm font-semibold ${
              canDownload
                ? "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
                : "pointer-events-none border-zinc-200 text-zinc-400 opacity-60"
            }`}
          >
            Descargar especificación.md
          </a>
          <a
            href={`/api/projects/${projectId}/export/architecture`}
            className={`rounded-xl border px-4 py-2 text-sm font-semibold ${
              canDownload
                ? "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
                : "pointer-events-none border-zinc-200 text-zinc-400 opacity-60"
            }`}
          >
            Descargar arquitectura.md
          </a>
        </div>
        {payload.exportArtifact?.status === "GENERATED" && (
          <p className="text-xs text-zinc-500">
            Última generación: versión {payload.exportArtifact.version}
            {payload.exportArtifact.generatedAt
              ? ` · ${new Date(payload.exportArtifact.generatedAt).toLocaleString()}`
              : ""}
          </p>
        )}
      </section>
    </div>
  );
}

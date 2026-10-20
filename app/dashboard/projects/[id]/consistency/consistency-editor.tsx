"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { ConsistencyDocument } from "@/lib/consistency/schema";
import { alertError, toastError, toastSuccess } from "@/lib/swal";

type Payload = {
  consistencyReport: {
    id: string;
    status: "DRAFT" | "BLOCKED" | "PASSED";
    version: number;
  } | null;
  document: ConsistencyDocument | null;
  definitionReady: boolean;
  dataModelApproved: boolean;
  apiSpecApproved: boolean;
  frontendApproved: boolean;
  architectureApproved: boolean;
  openBlocking: number;
};

function statusBadge(status: string) {
  if (status === "PASSED") {
    return "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200";
  }
  if (status === "BLOCKED") {
    return "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100";
  }
  return "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200";
}

export function ConsistencyEditor({ projectId }: { projectId: string }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolutionDraft, setResolutionDraft] = useState<Record<string, string>>(
    {},
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  const applyPayload = useCallback((data: Payload) => {
    setPayload(data);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/consistency`);
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "No se pudo cargar la consistencia");
      }
      applyPayload(body as Payload);
      setLoadError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido";
      setLoadError(message);
      await alertError("Error al cargar consistencia", message);
    } finally {
      setLoading(false);
    }
  }, [applyPayload, projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  const locked = payload?.consistencyReport?.status === "PASSED";
  const pipelineReady =
    payload?.definitionReady &&
    payload?.dataModelApproved &&
    payload?.apiSpecApproved &&
    payload?.frontendApproved &&
    payload?.architectureApproved;

  async function onGenerate() {
    if (generating || locked) return;
    setGenerating(true);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/consistency/generate`,
        { method: "POST" },
      );
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo evaluar");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Consistencia evaluada");
    } finally {
      setGenerating(false);
    }
  }

  async function onResolve(findingId: string) {
    if (!payload?.consistencyReport || locked || resolvingId) return;
    const resolution = resolutionDraft[findingId]?.trim() ?? "";
    if (!resolution) {
      await toastError("Escribe cómo se resolvió el hallazgo");
      return;
    }
    setResolvingId(findingId);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/consistency/resolve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            findingId,
            resolution,
            version: payload.consistencyReport.version,
          }),
        },
      );
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo resolver");
        if (res.status === 409) await load();
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Hallazgo resuelto");
    } finally {
      setResolvingId(null);
    }
  }

  async function onApprove() {
    if (approving || locked) return;
    setApproving(true);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/consistency/approve`,
        { method: "POST" },
      );
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo aprobar");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Consistencia PASSED");
    } finally {
      setApproving(false);
    }
  }

  async function onReopen() {
    if (reopening || !locked) return;
    setReopening(true);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/consistency/reopen`,
        { method: "POST" },
      );
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo reabrir");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Consistencia reabierta");
    } finally {
      setReopening(false);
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
        {loadError ?? "Consistencia no disponible"}
      </p>
    );
  }

  const findings = payload.document?.findings ?? [];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link
          href={`/dashboard/projects/${projectId}`}
          className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-400"
        >
          ← Volver al proyecto
        </Link>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Consistencia transversal
          </h1>
          {payload.consistencyReport && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadge(payload.consistencyReport.status)}`}
            >
              {payload.consistencyReport.status}
            </span>
          )}
        </div>
        <p className="mt-2 text-sm text-zinc-500">
          Valida requisitos↔datos↔API↔UI↔arquitectura y contradicciones de
          roles. Gate previo a exportar.
          {payload.consistencyReport
            ? ` Versión ${payload.consistencyReport.version}.`
            : ""}
        </p>
      </div>

      {!pipelineReady && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          Para un informe limpio, completa definición READY y aprueba modelo,
          API, frontend y arquitectura.{" "}
          <Link
            href={`/dashboard/projects/${projectId}/architecture`}
            className="font-semibold underline"
          >
            Arquitectura
          </Link>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={generating || locked}
          onClick={() => void onGenerate()}
          className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {generating
            ? "Evaluando…"
            : payload.consistencyReport
              ? "Revalidar"
              : "Evaluar consistencia"}
        </button>
        {payload.consistencyReport && !locked && (
          <button
            type="button"
            disabled={approving || payload.openBlocking > 0}
            onClick={() => void onApprove()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            {approving ? "Aprobando…" : "Marcar PASSED"}
          </button>
        )}
        {locked && (
          <button
            type="button"
            disabled={reopening}
            onClick={() => void onReopen()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            {reopening ? "Reabriendo…" : "Reabrir"}
          </button>
        )}
        {locked && (
          <Link
            href={`/dashboard/projects/${projectId}/export`}
            className="rounded-xl border border-teal-600 px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950"
          >
            Continuar a Exportación →
          </Link>
        )}
      </div>

      {payload.document && (
        <section className="flex flex-col gap-4">
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {payload.document.summary}
          </p>
          <p className="text-xs text-zinc-500">
            Bloqueos abiertos: {payload.openBlocking}
          </p>

          <ul className="flex flex-col gap-3">
            {findings.map((finding) => (
              <li
                key={finding.id}
                className="rounded-xl border border-zinc-200 px-4 py-3 dark:border-zinc-800"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      finding.severity === "BLOCKING"
                        ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                    }`}
                  >
                    {finding.severity}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      finding.status === "RESOLVED"
                        ? "bg-teal-100 text-teal-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {finding.status}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {finding.stages.join(" · ")}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold">{finding.title}</h3>
                <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                  {finding.detail}
                </p>
                {finding.resolution && (
                  <p className="mt-2 text-xs text-teal-700 dark:text-teal-300">
                    Resolución: {finding.resolution}
                  </p>
                )}
                {!locked && finding.status === "OPEN" && (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      value={resolutionDraft[finding.id] ?? ""}
                      onChange={(event) =>
                        setResolutionDraft((prev) => ({
                          ...prev,
                          [finding.id]: event.target.value,
                        }))
                      }
                      placeholder="Cómo se resolvió / decisión tomada"
                      className="flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      disabled={resolvingId === finding.id}
                      onClick={() => void onResolve(finding.id)}
                      className="rounded-xl border border-zinc-300 px-3 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
                    >
                      {resolvingId === finding.id ? "…" : "Resolver"}
                    </button>
                  </div>
                )}
              </li>
            ))}
            {findings.length === 0 && (
              <li className="text-sm text-zinc-500">
                Sin hallazgos. Ejecuta una evaluación.
              </li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}

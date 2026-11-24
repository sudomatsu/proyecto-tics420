"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileDown,
  FlaskConical,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Panel, PrimaryButton } from "@/app/components/ui/page-shell";
import { StageHeader } from "@/app/components/ui/stage-header";
import { StatusBadge } from "@/app/components/ui/status-badge";
import type { ExportReviewPayload } from "@/lib/export/service";
import {
  UNIT_TEST_FOCUSES,
  type UnitTestCase,
  type UnitTestFocus,
} from "@/lib/export/unit-tests-schema";
import { alertError, toastError, toastSuccess, withLoading } from "@/lib/swal";

export function ExportReview({ projectId }: { projectId: string }) {
  const [payload, setPayload] = useState<ExportReviewPayload | null>(null);
  const [unitTests, setUnitTests] = useState<UnitTestCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftFocus, setDraftFocus] = useState<UnitTestFocus>("api");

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
          const next = body as ExportReviewPayload;
          setPayload(next);
          setUnitTests(next.unitTests ?? []);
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

  async function persistUnitTests(next: UnitTestCase[]) {
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/export/unit-tests`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitTests: next }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "No se pudo guardar");
      }
      setUnitTests(body.unitTests as UnitTestCase[]);
      await toastSuccess("Pruebas unitarias guardadas");
    } catch (err) {
      await toastError(
        err instanceof Error ? err.message : "No se pudo guardar",
      );
    } finally {
      setSaving(false);
    }
  }

  async function onSuggest() {
    if (suggesting) return;
    setSuggesting(true);
    try {
      await withLoading(
        {
          title: "Sugiriendo pruebas",
          text: "Derivando casos desde API y definición…",
        },
        async () => {
          const res = await fetch(
            `/api/projects/${projectId}/export/unit-tests/suggest`,
            { method: "POST" },
          );
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? "No se pudo sugerir");
          }
          setUnitTests(body.unitTests as UnitTestCase[]);
          await toastSuccess(
            body.added
              ? `+${body.added} pruebas sugeridas`
              : "Sin casos nuevos (ya estaban)",
          );
        },
      );
    } catch (err) {
      await toastError(
        err instanceof Error ? err.message : "No se pudo sugerir",
      );
    } finally {
      setSuggesting(false);
    }
  }

  async function onAddManual() {
    const title = draftTitle.trim();
    const description = draftDescription.trim();
    if (!title || !description) {
      await toastError("Título y descripción son obligatorios");
      return;
    }
    const next: UnitTestCase[] = [
      ...unitTests,
      {
        id: `ut_${crypto.randomUUID().slice(0, 12)}`,
        title,
        description,
        focus: draftFocus,
        source: "manual",
      },
    ];
    setDraftTitle("");
    setDraftDescription("");
    await persistUnitTests(next);
  }

  async function onRemove(id: string) {
    await persistUnitTests(unitTests.filter((t) => t.id !== id));
  }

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
          const next = body as ExportReviewPayload;
          setPayload(next);
          setUnitTests(next.unitTests ?? []);
        },
      );
      await toastSuccess("Markdown generados (incluye §8 pruebas)");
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
        description="Revisa el estado de cada etapa, sugiere pruebas unitarias, resuelve bloqueos del gate y descarga los Markdown para una IA externa."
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

      <Panel title="Pruebas unitarias" icon={FlaskConical}>
        <p className="mb-3 text-sm text-slate-600">
          Sugiere casos desde la API y la definición, o agrega los tuyos. Se
          incluyen en la sección 8 del Markdown al regenerar.
        </p>
        <div className="mb-4 flex flex-wrap gap-2">
          <PrimaryButton
            type="button"
            disabled={suggesting}
            onClick={() => void onSuggest()}
          >
            {suggesting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sugiriendo…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Sugerir pruebas
              </>
            )}
          </PrimaryButton>
        </div>

        {unitTests.length ? (
          <ul className="mb-4 divide-y divide-slate-200 rounded-xl border border-slate-200">
            {unitTests.map((test) => (
              <li
                key={test.id}
                className="flex items-start justify-between gap-3 px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-semibold text-slate-900">{test.title}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {test.focus} · {test.source}
                  </p>
                  <p className="mt-1 text-slate-600">{test.description}</p>
                </div>
                <button
                  type="button"
                  className="ui-focus rounded-lg p-2 text-slate-500 hover:bg-red-50 hover:text-red-700"
                  aria-label={`Eliminar ${test.title}`}
                  disabled={saving}
                  onClick={() => void onRemove(test.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">
            Todavía no hay pruebas. Usa «Sugerir» o el formulario.
          </p>
        )}

        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-800">Agregar manual</p>
          <input
            className="ui-focus w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            placeholder="Título del caso"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
          />
          <textarea
            className="ui-focus min-h-20 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            placeholder="Qué debe verificar la prueba"
            value={draftDescription}
            onChange={(e) => setDraftDescription(e.target.value)}
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-slate-600">
              Foco{" "}
              <select
                className="ui-focus ml-2 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm"
                value={draftFocus}
                onChange={(e) =>
                  setDraftFocus(e.target.value as UnitTestFocus)
                }
              >
                {UNIT_TEST_FOCUSES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
            <PrimaryButton
              type="button"
              disabled={saving}
              onClick={() => void onAddManual()}
            >
              <Plus className="h-4 w-4" />
              Agregar
            </PrimaryButton>
          </div>
        </div>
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
            Descargar especificación.md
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
            Descargar arquitectura.md
          </a>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Primero genera ambos documentos (gate en verde). Las pruebas
          unitarias del panel se escriben en §8 de la especificación.
        </p>
        {payload.exportArtifact?.status === "GENERATED" ? (
          <p className="mt-1 text-xs text-slate-500">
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

"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  EDGE_CASE_LABELS,
  SECTION_STEPS,
  type DefinitionSections,
  type EdgeCaseKey,
} from "@/lib/definition/schema";
import { alertError, toastError, toastSuccess } from "@/lib/swal";

type Blocker = {
  id: string;
  code: string;
  section: string;
  question: string;
  reason: string;
  severity: "BLOCKING" | "OPEN";
  status: "OPEN" | "RESOLVED";
  answer: string | null;
};

type DefinitionResponse = {
  definition: {
    id: string;
    status: "DRAFT" | "BLOCKED" | "READY";
    version: number;
  };
  sections: DefinitionSections;
  blockers: Blocker[];
  evaluation: {
    canMarkReady: boolean;
    openBlockingCount: number;
    completeness: { id: string; complete: boolean }[];
  };
};

const EDGE_KEYS = Object.keys(EDGE_CASE_LABELS) as EdgeCaseKey[];

function listToText(values: string[]) {
  return values.join("\n");
}

function textToList(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function statusBadge(status: string) {
  if (status === "READY") {
    return "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200";
  }
  if (status === "BLOCKED") {
    return "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200";
  }
  return "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200";
}

export function DefinitionWizard({ projectId }: { projectId: string }) {
  const [step, setStep] = useState(0);
  const [payload, setPayload] = useState<DefinitionResponse | null>(null);
  const [draft, setDraft] = useState<DefinitionSections | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [marking, setMarking] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveAnswers, setResolveAnswers] = useState<Record<string, string>>(
    {},
  );
  const [loadError, setLoadError] = useState<string | null>(null);

  const currentStep = SECTION_STEPS[step];

  const applyPayload = useCallback((data: DefinitionResponse) => {
    setPayload(data);
    setDraft(data.sections);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/definition`);
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "No se pudo cargar la definición");
      }
      applyPayload(body as DefinitionResponse);
      setLoadError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido";
      setLoadError(message);
      await alertError("Error al cargar la definición", message);
    } finally {
      setLoading(false);
    }
  }, [applyPayload, projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  const openBlockers = useMemo(
    () => payload?.blockers.filter((b) => b.status === "OPEN") ?? [],
    [payload],
  );

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!payload || !draft || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/definition`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sections: draft,
          version: payload.definition.version,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo guardar");
        if (res.status === 409) {
          await load();
        }
        return;
      }
      applyPayload(body as DefinitionResponse);
      await toastSuccess("Definición guardada");
    } finally {
      setSaving(false);
    }
  }

  async function onMarkReady() {
    if (!payload || marking) return;
    setMarking(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/definition/ready`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se puede marcar como lista");
        if (res.status === 422) {
          await load();
        }
        return;
      }
      applyPayload(body as DefinitionResponse);
      await toastSuccess("Definición marcada como lista");
    } finally {
      setMarking(false);
    }
  }

  async function onResolve(blockerId: string) {
    if (resolvingId) return;
    const answer = resolveAnswers[blockerId]?.trim() ?? "";
    if (!answer) {
      await toastError("Escribe una respuesta para desbloquear");
      return;
    }
    setResolvingId(blockerId);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/definition/blockers/${blockerId}/resolve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answer }),
        },
      );
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo resolver el bloqueo");
        return;
      }
      applyPayload(body as DefinitionResponse);
      setResolveAnswers((prev) => {
        const next = { ...prev };
        delete next[blockerId];
        return next;
      });
      await toastSuccess("Bloqueo resuelto");
    } finally {
      setResolvingId(null);
    }
  }

  if (loading) {
    return (
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
    );
  }

  if (!payload || !draft) {
    return (
      <p className="text-sm text-red-600">
        {loadError ?? "Definición no disponible"}
      </p>
    );
  }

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
            Definición del producto
          </h1>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadge(payload.definition.status)}`}
          >
            {payload.definition.status}
          </span>
        </div>
        <p className="mt-2 text-sm text-zinc-500">
          Completa las secciones para convertir la idea en una definición usable.
          Versión {payload.definition.version} ·{" "}
          {payload.evaluation.openBlockingCount} bloqueos abiertos
        </p>
      </div>

      <nav className="flex flex-wrap gap-2">
        {SECTION_STEPS.map((item, index) => {
          const complete = payload.evaluation.completeness.find(
            (c) => c.id === item.id,
          )?.complete;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setStep(index)}
              className={`rounded-xl px-3 py-2 text-sm font-medium ${
                index === step
                  ? "bg-teal-700 text-white"
                  : "border border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
              }`}
            >
              {complete ? "✓ " : ""}
              {item.title}
            </button>
          );
        })}
      </nav>

      <form onSubmit={onSave} className="flex flex-col gap-5">
        <div>
          <h2 className="text-lg font-semibold">{currentStep.title}</h2>
          <p className="mt-1 text-sm text-zinc-500">{currentStep.description}</p>
        </div>

        {currentStep.id === "problema" && (
          <>
            <Field
              label="Problema"
              value={draft.problema}
              onChange={(value) => setDraft({ ...draft, problema: value })}
              disabled={saving}
              rows={3}
            />
            <Field
              label="Contexto"
              value={draft.contexto}
              onChange={(value) => setDraft({ ...draft, contexto: value })}
              disabled={saving}
              rows={3}
            />
            <Field
              label="Situación actual"
              value={draft.situacionActual}
              onChange={(value) =>
                setDraft({ ...draft, situacionActual: value })
              }
              disabled={saving}
              rows={3}
            />
            <Field
              label="Necesidad (no features)"
              value={draft.necesidad}
              onChange={(value) => setDraft({ ...draft, necesidad: value })}
              disabled={saving}
              rows={3}
            />
            <Field
              label="Features propuestas (opcional, separadas de la necesidad)"
              value={draft.featuresPropuestas}
              onChange={(value) =>
                setDraft({ ...draft, featuresPropuestas: value })
              }
              disabled={saving}
              rows={3}
            />
            <Field
              label="Resultados esperados"
              value={draft.resultadosEsperados}
              onChange={(value) =>
                setDraft({ ...draft, resultadosEsperados: value })
              }
              disabled={saving}
              rows={3}
            />
          </>
        )}

        {currentStep.id === "usuarios_mvp" && (
          <>
            <Field
              label="Tipos de usuario (uno por línea)"
              value={listToText(draft.tiposUsuario)}
              onChange={(value) =>
                setDraft({ ...draft, tiposUsuario: textToList(value) })
              }
              disabled={saving}
              rows={4}
            />
            <Field
              label="MVP incluye (uno por línea)"
              value={listToText(draft.mvpIncluye)}
              onChange={(value) =>
                setDraft({ ...draft, mvpIncluye: textToList(value) })
              }
              disabled={saving}
              rows={4}
            />
            <Field
              label="MVP excluye (uno por línea)"
              value={listToText(draft.mvpExcluye)}
              onChange={(value) =>
                setDraft({ ...draft, mvpExcluye: textToList(value) })
              }
              disabled={saving}
              rows={3}
            />
            <Field
              label="Recorrido principal"
              value={draft.recorridoPrincipal}
              onChange={(value) =>
                setDraft({ ...draft, recorridoPrincipal: value })
              }
              disabled={saving}
              rows={4}
            />
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">¿Es multi-usuario con roles?</span>
              <select
                value={draft.esMultiUsuario}
                disabled={saving}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    esMultiUsuario: event.target.value as
                      | ""
                      | "si"
                      | "no",
                  })
                }
                className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950"
              >
                <option value="">Seleccionar…</option>
                <option value="si">Sí</option>
                <option value="no">No</option>
              </select>
            </label>
          </>
        )}

        {currentStep.id === "requisitos" && (
          <>
            <Field
              label="Requisitos funcionales (uno por línea)"
              value={listToText(draft.requisitosFuncionales)}
              onChange={(value) =>
                setDraft({
                  ...draft,
                  requisitosFuncionales: textToList(value),
                })
              }
              disabled={saving}
              rows={4}
            />
            <Field
              label="Reglas de negocio (uno por línea)"
              value={listToText(draft.reglasNegocio)}
              onChange={(value) =>
                setDraft({ ...draft, reglasNegocio: textToList(value) })
              }
              disabled={saving}
              rows={3}
            />
            <Field
              label="Restricciones técnicas (uno por línea)"
              value={listToText(draft.restricciones)}
              onChange={(value) =>
                setDraft({ ...draft, restricciones: textToList(value) })
              }
              disabled={saving}
              rows={3}
            />
            <Field
              label="Integraciones externas (uno por línea)"
              value={listToText(draft.integraciones)}
              onChange={(value) =>
                setDraft({ ...draft, integraciones: textToList(value) })
              }
              disabled={saving}
              rows={3}
            />
            <Field
              label="Seguridad (uno por línea)"
              value={listToText(draft.seguridad)}
              onChange={(value) =>
                setDraft({ ...draft, seguridad: textToList(value) })
              }
              disabled={saving}
              rows={3}
            />
          </>
        )}

        {currentStep.id === "casos_borde" && (
          <>
            {EDGE_KEYS.map((key) => (
              <Field
                key={key}
                label={EDGE_CASE_LABELS[key]}
                value={draft.casosBorde[key] ?? ""}
                onChange={(value) =>
                  setDraft({
                    ...draft,
                    casosBorde: { ...draft.casosBorde, [key]: value },
                  })
                }
                disabled={saving}
                rows={2}
              />
            ))}
          </>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={step === 0 || saving}
            onClick={() => setStep((value) => Math.max(0, value - 1))}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Anterior
          </button>
          <button
            type="button"
            disabled={step >= SECTION_STEPS.length - 1 || saving}
            onClick={() =>
              setStep((value) => Math.min(SECTION_STEPS.length - 1, value + 1))
            }
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Siguiente
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Guardando…" : "Guardar sección"}
          </button>
        </div>
      </form>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Preguntas bloqueantes</h2>
        {openBlockers.length === 0 ? (
          <p className="text-sm text-zinc-500">
            No hay bloqueos abiertos. Puedes marcar la definición como lista.
          </p>
        ) : (
          <ul className="flex flex-col gap-4">
            {openBlockers.map((blocker) => {
              const busy = resolvingId === blocker.id;
              return (
                <li
                  key={blocker.id}
                  className="border-b border-zinc-200 pb-4 dark:border-zinc-800"
                >
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
                    {blocker.severity === "BLOCKING" ? "Bloqueante · " : "Abierta · "}
                    {blocker.question}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">{blocker.reason}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input
                      value={resolveAnswers[blocker.id] ?? ""}
                      onChange={(event) =>
                        setResolveAnswers((prev) => ({
                          ...prev,
                          [blocker.id]: event.target.value,
                        }))
                      }
                      disabled={busy || resolvingId !== null}
                      placeholder="Respuesta para desbloquear"
                      className="min-w-[220px] flex-1 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <button
                      type="button"
                      disabled={busy || resolvingId !== null}
                      onClick={() => void onResolve(blocker.id)}
                      className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
                    >
                      {busy ? "Resolviendo…" : "Resolver"}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">Resumen</h2>
        <p className="text-sm text-zinc-500">
          La definición solo puede marcarse lista cuando no quedan decisiones
          bloqueantes. Las preguntas abiertas temporales no impiden avanzar.
        </p>
        <button
          type="button"
          disabled={
            marking ||
            !payload.evaluation.canMarkReady ||
            payload.definition.status === "READY"
          }
          onClick={() => void onMarkReady()}
          className="w-fit rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {payload.definition.status === "READY"
            ? "Ya está lista"
            : marking
              ? "Marcando…"
              : "Marcar definición lista"}
        </button>
        {payload.definition.status === "READY" && (
          <Link
            href={`/dashboard/projects/${projectId}/datamodel`}
            className="w-fit rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            Ir al modelo de datos
          </Link>
        )}
      </section>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  rows?: number;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <textarea
        value={value}
        rows={rows}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950"
      />
    </label>
  );
}

"use client";

import { ChevronDown, ChevronRight, Lock, Network, Shield } from "lucide-react";
import { AiBadge, useAiStatus } from "@/app/components/ui/ai-badge";
import { ClaudeModifications } from "@/app/components/ui/claude-modifications";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { StageHeader } from "@/app/components/ui/stage-header";
import { nextStepHref } from "@/lib/pipeline-next";
import {
  formatApiBody,
  methodTone,
  statusTone,
} from "@/lib/apispec/format";
import {
  HTTP_METHODS,
  type ApiEndpoint,
  type ApiSpecDocument,
  type HttpMethod,
} from "@/lib/apispec/schema";
import {
  alertError,
  confirmGoToNextStep,
  toastError,
  toastSuccess,
  withLoading,
} from "@/lib/swal";

type Payload = {
  apiSpec: {
    id: string;
    status: "DRAFT" | "APPROVED";
    version: number;
  } | null;
  document: ApiSpecDocument | null;
  definitionReady: boolean;
  definitionStatus: string | null;
  dataModelApproved: boolean;
  dataModelStatus: string | null;
};


export function ApiSpecEditor({ projectId }: { projectId: string }) {
  const router = useRouter();
  const nextStep = nextStepHref(projectId, "apispec");
  const { configured: aiConfigured } = useAiStatus();
  const [payload, setPayload] = useState<Payload | null>(null);
  const [draft, setDraft] = useState<ApiSpecDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generateElapsed, setGenerateElapsed] = useState(0);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [modifications, setModifications] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!generating) {
      setGenerateElapsed(0);
      return;
    }
    const started = Date.now();
    const id = window.setInterval(() => {
      setGenerateElapsed(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [generating]);

  const applyPayload = useCallback((data: Payload) => {
    setPayload(data);
    setDraft(data.document);
  }, []);

  const load = useCallback(async () => {
    try {
      await withLoading(
        {
          title: "Cargando especificación API",
          text: "Obteniendo endpoints y ejemplos…",
        },
        async () => {
          const res = await fetch(`/api/projects/${projectId}/apispec`);
          const body = await res.json();
          if (!res.ok) {
            throw new Error(
              body.error ?? "No se pudo cargar la especificación",
            );
          }
          applyPayload(body as Payload);
        },
      );
      setLoadError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido";
      setLoadError(message);
      await alertError("Error al cargar la API", message);
    } finally {
      setLoading(false);
    }
  }, [applyPayload, projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  const locked = payload?.apiSpec?.status === "APPROVED";
  const canGenerate =
    Boolean(payload?.definitionReady && payload?.dataModelApproved) && !locked;

  async function onGenerate() {
    if (generating) return;
    setGenerating(true);
    try {
      await withLoading(
        {
          title: "Generando especificación API",
          text: "Inventario de endpoints y ejemplos de respuesta. Puede tardar 15–40s.",
        },
        async () => {
          const res = await fetch(
            `/api/projects/${projectId}/apispec/generate`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                modifications: modifications.trim() || undefined,
              }),
            },
          );
          let body: { error?: string } & Partial<Payload>;
          try {
            body = (await res.json()) as { error?: string } & Partial<Payload>;
          } catch {
            throw new Error(
              "Respuesta inválida del servidor. Intenta de nuevo.",
            );
          }
          if (!res.ok) {
            throw new Error(body.error ?? "No se pudo generar");
          }
          applyPayload(body as Payload);
        },
      );
      await toastSuccess("Especificación API generada");
    } catch (err) {
      await toastError(
        err instanceof Error ? err.message : "Error de red al generar la API",
      );
    } finally {
      setGenerating(false);
    }
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!payload?.apiSpec || !draft || saving || locked) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/apispec`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          version: payload.apiSpec.version,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo guardar");
        if (res.status === 409) await load();
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Especificación guardada");
    } finally {
      setSaving(false);
    }
  }

  async function onApprove() {
    if (approving || locked) return;
    setApproving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/apispec/approve`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo aprobar");
        return;
      }
      applyPayload(body as Payload);
      if (
        nextStep &&
        (await confirmGoToNextStep({
          title: "API aprobada",
          nextStepLabel: nextStep.label,
        }))
      ) {
        router.push(nextStep.href);
        return;
      }
      await toastSuccess("API aprobada");
    } finally {
      setApproving(false);
    }
  }

  async function onReopen() {
    if (reopening || !locked) return;
    setReopening(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/apispec/reopen`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo reabrir");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("API reabierta");
    } finally {
      setReopening(false);
    }
  }

  function updateEndpoint(index: number, next: ApiEndpoint) {
    if (!draft) return;
    const endpoints = [...draft.endpoints];
    endpoints[index] = next;
    setDraft({ ...draft, endpoints });
  }

  if (loading) {
    return (
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-200" />
    );
  }

  if (!payload) {
    return (
      <p className="text-sm text-red-600">
        {loadError ?? "Especificación no disponible"}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        projectId={projectId}
        title="Especificación API"
        description={`Inventario y contratos del producto ideado.${
          payload.apiSpec
            ? ` Versión ${payload.apiSpec.version}.`
            : " Aún no hay especificación."
        }`}
        status={payload.apiSpec?.status}
        icon={Network}
        actions={<AiBadge />}
      />

      {(!payload.definitionReady || !payload.dataModelApproved) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Se requiere definición <strong>READY</strong> (
          {payload.definitionStatus ?? "sin definición"}) y modelo de datos{" "}
          <strong>APPROVED</strong> ({payload.dataModelStatus ?? "sin modelo"}
          ).{" "}
          <Link
            href={`/dashboard/projects/${projectId}/definition`}
            className="font-semibold underline"
          >
            Definición
          </Link>
          {" · "}
          <Link
            href={`/dashboard/projects/${projectId}/datamodel`}
            className="font-semibold underline"
          >
            Modelo de datos
          </Link>
        </div>
      )}

      {aiConfigured && !locked ? (
        <ClaudeModifications
          value={modifications}
          onChange={setModifications}
          disabled={generating}
          placeholder="Ej: agrega PATCH /api/projects/:id, quita endpoints de billing, auth obligatorio en todo…"
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={generating || !canGenerate}
          onClick={() => void onGenerate()}
          className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {generating
            ? `Generando… ${generateElapsed}s`
            : `${payload.apiSpec ? "Regenerar inventario" : "Generar inventario"}${aiConfigured ? " · Claude" : ""}`}
        </button>
        {payload.apiSpec && !locked && (
          <button
            type="button"
            disabled={approving}
            onClick={() => void onApprove()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60"
          >
            {approving ? "Aprobando…" : "Aprobar API"}
          </button>
        )}
        {locked && (
          <button
            type="button"
            disabled={reopening}
            onClick={() => void onReopen()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60"
          >
            {reopening ? "Reabriendo…" : "Reabrir para editar"}
          </button>
        )}
        {locked && nextStep ? (
          <Link
            href={nextStep.href}
            className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600"
          >
            Siguiente paso: {nextStep.label} →
          </Link>
        ) : null}
      </div>

      {draft && payload.apiSpec && (
        <form onSubmit={onSave} className="flex flex-col gap-6">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Explicación general</span>
            <textarea
              value={draft.explanation}
              disabled={locked || saving}
              rows={3}
              onChange={(event) =>
                setDraft({ ...draft, explanation: event.target.value })
              }
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-60"
            />
          </label>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Endpoints ({draft.endpoints.length})
            </h2>
            <p className="text-sm text-slate-500">
              Expande cada ruta para ver parámetros, body de entrada y ejemplos
              de lo que devuelve por código de estado.
            </p>
            <ul className="flex flex-col gap-3">
              {draft.endpoints.map((endpoint, index) => {
                const open = expandedId === endpoint.id;
                const requestExample = formatApiBody(endpoint.requestBody);
                return (
                  <li
                    key={endpoint.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(open ? null : endpoint.id)
                      }
                      className="ui-focus flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50"
                    >
                      <span className="mt-0.5 text-slate-400">
                        {open ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold ${methodTone(endpoint.method)}`}
                          >
                            {endpoint.method}
                          </span>
                          <span className="font-mono text-sm font-semibold text-slate-900">
                            {endpoint.path}
                          </span>
                          {endpoint.requiresAuth ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600"
                              title="Requiere autenticación"
                            >
                              <Lock className="h-3 w-3" /> Auth
                            </span>
                          ) : null}
                          {endpoint.requiresProjectAccess ? (
                            <span
                              className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-violet-700"
                              title="Autorización de proyecto"
                            >
                              <Shield className="h-3 w-3" /> Proyecto
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-1 block text-sm text-slate-600">
                          {endpoint.summary}
                        </span>
                        <span className="mt-2 flex flex-wrap gap-1.5">
                          {endpoint.responses.map((response) => {
                            const tone = statusTone(response.status);
                            return (
                              <span
                                key={`${endpoint.id}-chip-${response.status}-${response.description}`}
                                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold ring-1 ring-inset ${tone.badge}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${tone.dot}`}
                                />
                                {response.status}
                              </span>
                            );
                          })}
                        </span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-slate-400">
                        {endpoint.operation}
                      </span>
                    </button>

                    {open ? (
                      <div className="space-y-5 border-t border-slate-100 bg-slate-50/60 px-4 py-4">
                        <div className="grid gap-3 md:grid-cols-2">
                          <label className="flex flex-col gap-1 text-sm">
                            <span className="font-medium text-slate-700">
                              Método
                            </span>
                            <select
                              value={endpoint.method}
                              disabled={locked || saving}
                              onChange={(event) =>
                                updateEndpoint(index, {
                                  ...endpoint,
                                  method: event.target.value as HttpMethod,
                                })
                              }
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 disabled:opacity-60"
                            >
                              {HTTP_METHODS.map((method) => (
                                <option key={method} value={method}>
                                  {method}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="flex flex-col gap-1 text-sm">
                            <span className="font-medium text-slate-700">
                              Path
                            </span>
                            <input
                              value={endpoint.path}
                              disabled={locked || saving}
                              onChange={(event) =>
                                updateEndpoint(index, {
                                  ...endpoint,
                                  path: event.target.value,
                                })
                              }
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono disabled:opacity-60"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-sm">
                            <span className="font-medium text-slate-700">
                              Operación
                            </span>
                            <input
                              value={endpoint.operation}
                              disabled={locked || saving}
                              onChange={(event) =>
                                updateEndpoint(index, {
                                  ...endpoint,
                                  operation: event.target.value,
                                })
                              }
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 disabled:opacity-60"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-sm">
                            <span className="font-medium text-slate-700">
                              Resumen
                            </span>
                            <input
                              value={endpoint.summary}
                              disabled={locked || saving}
                              onChange={(event) =>
                                updateEndpoint(index, {
                                  ...endpoint,
                                  summary: event.target.value,
                                })
                              }
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 disabled:opacity-60"
                            />
                          </label>
                          <label className="flex flex-col gap-1 text-sm md:col-span-2">
                            <span className="font-medium text-slate-700">
                              Origen MVP
                            </span>
                            <input
                              value={endpoint.mvpSource}
                              disabled={locked || saving}
                              onChange={(event) =>
                                updateEndpoint(index, {
                                  ...endpoint,
                                  mvpSource: event.target.value,
                                })
                              }
                              className="rounded-xl border border-slate-300 bg-white px-3 py-2 disabled:opacity-60"
                            />
                          </label>
                          <label className="flex items-center gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={endpoint.requiresAuth}
                              disabled={locked || saving}
                              onChange={(event) =>
                                updateEndpoint(index, {
                                  ...endpoint,
                                  requiresAuth: event.target.checked,
                                })
                              }
                            />
                            Requiere autenticación (401)
                          </label>
                          <label className="flex items-center gap-2 text-sm text-slate-700">
                            <input
                              type="checkbox"
                              checked={endpoint.requiresProjectAccess}
                              disabled={locked || saving}
                              onChange={(event) =>
                                updateEndpoint(index, {
                                  ...endpoint,
                                  requiresProjectAccess: event.target.checked,
                                })
                              }
                            />
                            Authz de proyecto (403)
                          </label>
                        </div>

                        <div>
                          <h3 className="mb-2 text-sm font-semibold text-slate-900">
                            Parámetros
                            <span className="ml-1 font-normal text-slate-500">
                              ({endpoint.params.length})
                            </span>
                          </h3>
                          {endpoint.params.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              Sin parámetros.
                            </p>
                          ) : (
                            <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white text-sm">
                              {endpoint.params.map((param) => (
                                <li
                                  key={`${endpoint.id}-${param.in}-${param.name}`}
                                  className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-3 py-2"
                                >
                                  <code className="font-semibold text-teal-800">
                                    {param.name}
                                  </code>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                                    {param.in}
                                  </span>
                                  <span className="font-mono text-xs text-slate-500">
                                    {param.type}
                                  </span>
                                  {param.required ? (
                                    <span className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                                      required
                                    </span>
                                  ) : (
                                    <span className="text-[11px] text-slate-400">
                                      opcional
                                    </span>
                                  )}
                                  {param.validation ? (
                                    <span className="text-xs text-slate-500">
                                      · {param.validation}
                                    </span>
                                  ) : null}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>

                        <div>
                          <h3 className="mb-2 text-sm font-semibold text-slate-900">
                            Body de entrada (ejemplo)
                          </h3>
                          {requestExample ? (
                            <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-900 p-3 font-mono text-xs leading-5 text-emerald-100">
                              {requestExample}
                            </pre>
                          ) : (
                            <p className="text-xs text-slate-500">
                              Este endpoint no envía body (solo path/query o sin
                              payload).
                            </p>
                          )}
                          {!locked ? (
                            <textarea
                              value={endpoint.requestBody ?? ""}
                              disabled={saving}
                              rows={requestExample ? 4 : 2}
                              placeholder='Ej: { "name": "…" }'
                              onChange={(event) =>
                                updateEndpoint(index, {
                                  ...endpoint,
                                  requestBody: event.target.value || undefined,
                                })
                              }
                              className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs disabled:opacity-60"
                              aria-label="Editar request body"
                            />
                          ) : null}
                        </div>

                        <div>
                          <h3 className="mb-2 text-sm font-semibold text-slate-900">
                            Respuestas
                            <span className="ml-1 font-normal text-slate-500">
                              ({endpoint.responses.length})
                            </span>
                          </h3>
                          <ul className="flex flex-col gap-3">
                            {endpoint.responses.map((response) => {
                              const tone = statusTone(response.status);
                              const example = formatApiBody(
                                response.bodySchema,
                              );
                              return (
                                <li
                                  key={`${endpoint.id}-${response.status}-${response.description}`}
                                  className="rounded-xl border border-slate-200 bg-white p-3"
                                >
                                  <div className="mb-2 flex flex-wrap items-center gap-2">
                                    <span
                                      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 font-mono text-xs font-bold ring-1 ring-inset ${tone.badge}`}
                                    >
                                      <span
                                        className={`h-1.5 w-1.5 rounded-full ${tone.dot}`}
                                      />
                                      {response.status}
                                    </span>
                                    <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                                      {tone.label}
                                    </span>
                                    <span className="text-sm text-slate-700">
                                      {response.description}
                                    </span>
                                  </div>
                                  {example ? (
                                    <div>
                                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                                        Ejemplo de body
                                      </p>
                                      <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs leading-5 text-emerald-100">
                                        {example}
                                      </pre>
                                    </div>
                                  ) : (
                                    <p className="text-xs text-slate-500">
                                      Sin body (p. ej. 204 No Content).
                                    </p>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>

          {!locked && (
            <button
              type="submit"
              disabled={saving}
              className="w-fit rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Guardando…" : "Guardar cambios"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}

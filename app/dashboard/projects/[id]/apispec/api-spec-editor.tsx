"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  HTTP_METHODS,
  type ApiEndpoint,
  type ApiSpecDocument,
  type HttpMethod,
} from "@/lib/apispec/schema";
import { alertError, toastError, toastSuccess } from "@/lib/swal";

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

function statusBadge(status: string) {
  if (status === "APPROVED") {
    return "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200";
  }
  return "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200";
}

export function ApiSpecEditor({ projectId }: { projectId: string }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [draft, setDraft] = useState<ApiSpecDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const applyPayload = useCallback((data: Payload) => {
    setPayload(data);
    setDraft(data.document);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/apispec`);
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "No se pudo cargar la especificación");
      }
      applyPayload(body as Payload);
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
      const res = await fetch(`/api/projects/${projectId}/apispec/generate`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo generar");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Especificación API generada");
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
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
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
            Especificación API
          </h1>
          {payload.apiSpec && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadge(payload.apiSpec.status)}`}
            >
              {payload.apiSpec.status}
            </span>
          )}
        </div>
        <p className="mt-2 text-sm text-zinc-500">
          Inventario y contratos del producto ideado.
          {payload.apiSpec
            ? ` Versión ${payload.apiSpec.version}.`
            : " Aún no hay especificación."}
        </p>
      </div>

      {(!payload.definitionReady || !payload.dataModelApproved) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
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

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={generating || !canGenerate}
          onClick={() => void onGenerate()}
          className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {generating
            ? "Generando…"
            : payload.apiSpec
              ? "Regenerar inventario"
              : "Generar inventario"}
        </button>
        {payload.apiSpec && !locked && (
          <button
            type="button"
            disabled={approving}
            onClick={() => void onApprove()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            {approving ? "Aprobando…" : "Aprobar API"}
          </button>
        )}
        {locked && (
          <button
            type="button"
            disabled={reopening}
            onClick={() => void onReopen()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            {reopening ? "Reabriendo…" : "Reabrir para editar"}
          </button>
        )}
        {locked && (
          <Link
            href={`/dashboard/projects/${projectId}/frontend`}
            className="rounded-xl border border-teal-600 px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950"
          >
            Continuar a Frontend →
          </Link>
        )}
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
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-950"
            />
          </label>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">
              Endpoints ({draft.endpoints.length})
            </h2>
            {draft.endpoints.map((endpoint, index) => {
              const open = expandedId === endpoint.id;
              return (
                <div
                  key={endpoint.id}
                  className="border-b border-zinc-200 pb-3 dark:border-zinc-800"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedId(open ? null : endpoint.id)
                    }
                    className="flex w-full items-center justify-between gap-3 text-left text-sm"
                  >
                    <span className="font-mono font-medium">
                      <span className="text-teal-700 dark:text-teal-400">
                        {endpoint.method}
                      </span>{" "}
                      {endpoint.path}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {endpoint.operation}
                    </span>
                  </button>

                  {open && (
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <label className="flex flex-col gap-1 text-sm">
                        <span className="font-medium">Método</span>
                        <select
                          value={endpoint.method}
                          disabled={locked || saving}
                          onChange={(event) =>
                            updateEndpoint(index, {
                              ...endpoint,
                              method: event.target.value as HttpMethod,
                            })
                          }
                          className="rounded-xl border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                        >
                          {HTTP_METHODS.map((method) => (
                            <option key={method} value={method}>
                              {method}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-sm">
                        <span className="font-medium">Path</span>
                        <input
                          value={endpoint.path}
                          disabled={locked || saving}
                          onChange={(event) =>
                            updateEndpoint(index, {
                              ...endpoint,
                              path: event.target.value,
                            })
                          }
                          className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm">
                        <span className="font-medium">Operación</span>
                        <input
                          value={endpoint.operation}
                          disabled={locked || saving}
                          onChange={(event) =>
                            updateEndpoint(index, {
                              ...endpoint,
                              operation: event.target.value,
                            })
                          }
                          className="rounded-xl border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm">
                        <span className="font-medium">Resumen</span>
                        <input
                          value={endpoint.summary}
                          disabled={locked || saving}
                          onChange={(event) =>
                            updateEndpoint(index, {
                              ...endpoint,
                              summary: event.target.value,
                            })
                          }
                          className="rounded-xl border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-sm md:col-span-2">
                        <span className="font-medium">Origen MVP</span>
                        <input
                          value={endpoint.mvpSource}
                          disabled={locked || saving}
                          onChange={(event) =>
                            updateEndpoint(index, {
                              ...endpoint,
                              mvpSource: event.target.value,
                            })
                          }
                          className="rounded-xl border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </label>
                      <label className="flex items-center gap-2 text-sm">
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
                      <label className="flex items-center gap-2 text-sm">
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
                      <label className="flex flex-col gap-1 text-sm md:col-span-2">
                        <span className="font-medium">Request body</span>
                        <textarea
                          value={endpoint.requestBody ?? ""}
                          disabled={locked || saving}
                          rows={2}
                          onChange={(event) =>
                            updateEndpoint(index, {
                              ...endpoint,
                              requestBody: event.target.value || undefined,
                            })
                          }
                          className="rounded-xl border border-zinc-300 bg-white px-3 py-2 font-mono text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </label>
                      <div className="md:col-span-2">
                        <p className="mb-1 text-sm font-medium">
                          Parámetros ({endpoint.params.length})
                        </p>
                        <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                          {endpoint.params.map((param) => (
                            <li key={`${endpoint.id}-${param.in}-${param.name}`}>
                              <code>
                                {param.in}:{param.name}
                              </code>{" "}
                              {param.type}
                              {param.required ? " · required" : ""}
                              {param.validation
                                ? ` · ${param.validation}`
                                : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="md:col-span-2">
                        <p className="mb-1 text-sm font-medium">
                          Respuestas ({endpoint.responses.length})
                        </p>
                        <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                          {endpoint.responses.map((response) => (
                            <li
                              key={`${endpoint.id}-${response.status}-${response.description}`}
                            >
                              <strong>{response.status}</strong> —{" "}
                              {response.description}
                              {response.bodySchema
                                ? ` · ${response.bodySchema}`
                                : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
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

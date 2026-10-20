"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { toMermaidScreenMap } from "@/lib/frontend/mermaid";
import type { FrontendSpecDocument } from "@/lib/frontend/schema";
import { alertError, toastError, toastSuccess } from "@/lib/swal";

type Payload = {
  frontendSpec: {
    id: string;
    status: "DRAFT" | "APPROVED";
    version: number;
  } | null;
  document: FrontendSpecDocument | null;
  definitionReady: boolean;
  definitionStatus: string | null;
  dataModelApproved: boolean;
  dataModelStatus: string | null;
  apiSpecApproved: boolean;
  apiSpecStatus: string | null;
};

type Tab = "map" | "mockups" | "matrix";

function statusBadge(status: string) {
  if (status === "APPROVED") {
    return "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200";
  }
  return "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200";
}

export function FrontendEditor({ projectId }: { projectId: string }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [draft, setDraft] = useState<FrontendSpecDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("map");
  const [expandedMockup, setExpandedMockup] = useState<string | null>(null);

  const applyPayload = useCallback((data: Payload) => {
    setPayload(data);
    setDraft(data.document);
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}/frontend`);
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "No se pudo cargar el frontend");
      }
      applyPayload(body as Payload);
      setLoadError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido";
      setLoadError(message);
      await alertError("Error al cargar el frontend", message);
    } finally {
      setLoading(false);
    }
  }, [applyPayload, projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  const locked = payload?.frontendSpec?.status === "APPROVED";
  const canGenerate =
    Boolean(
      payload?.definitionReady &&
        payload?.dataModelApproved &&
        payload?.apiSpecApproved,
    ) && !locked;

  const mermaid = useMemo(
    () => (draft ? toMermaidScreenMap(draft) : ""),
    [draft],
  );

  async function onGenerate() {
    if (generating) return;
    setGenerating(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/frontend/generate`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo generar");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Frontend generado");
    } finally {
      setGenerating(false);
    }
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!payload?.frontendSpec || !draft || saving || locked) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/frontend`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          version: payload.frontendSpec.version,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo guardar");
        if (res.status === 409) await load();
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Frontend guardado");
    } finally {
      setSaving(false);
    }
  }

  async function onApprove() {
    if (approving || locked) return;
    setApproving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/frontend/approve`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo aprobar");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Frontend aprobado");
    } finally {
      setApproving(false);
    }
  }

  async function onReopen() {
    if (reopening || !locked) return;
    setReopening(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/frontend/reopen`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo reabrir");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Frontend reabierto");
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
        {loadError ?? "Frontend no disponible"}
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
            Frontend del producto
          </h1>
          {payload.frontendSpec && (
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadge(payload.frontendSpec.status)}`}
            >
              {payload.frontendSpec.status}
            </span>
          )}
        </div>
        <p className="mt-2 text-sm text-zinc-500">
          Mapa de pantallas, mockups y matriz acción→API→rol.
          {payload.frontendSpec
            ? ` Versión ${payload.frontendSpec.version}.`
            : " Aún no hay especificación."}
        </p>
      </div>

      {(!payload.definitionReady ||
        !payload.dataModelApproved ||
        !payload.apiSpecApproved) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-100">
          Se requiere definición <strong>READY</strong> (
          {payload.definitionStatus ?? "sin definición"}), modelo{" "}
          <strong>APPROVED</strong> ({payload.dataModelStatus ?? "sin modelo"})
          y API <strong>APPROVED</strong> (
          {payload.apiSpecStatus ?? "sin API"}).{" "}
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
            Modelo
          </Link>
          {" · "}
          <Link
            href={`/dashboard/projects/${projectId}/apispec`}
            className="font-semibold underline"
          >
            API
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
            : payload.frontendSpec
              ? "Regenerar frontend"
              : "Generar frontend"}
        </button>
        {payload.frontendSpec && !locked && (
          <button
            type="button"
            disabled={approving}
            onClick={() => void onApprove()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:hover:bg-zinc-900"
          >
            {approving ? "Aprobando…" : "Aprobar frontend"}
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
            href={`/dashboard/projects/${projectId}/architecture`}
            className="rounded-xl border border-teal-600 px-4 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50 dark:text-teal-400 dark:hover:bg-teal-950"
          >
            Continuar a Arquitectura →
          </Link>
        )}
      </div>

      {draft && payload.frontendSpec && (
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

          <div className="flex flex-wrap gap-2 border-b border-zinc-200 pb-2 dark:border-zinc-800">
            {(
              [
                ["map", "Mapa de pantallas"],
                ["mockups", "Mockups"],
                ["matrix", "Matriz roles"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  tab === id
                    ? "bg-teal-700 text-white"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "map" && (
            <section className="flex flex-col gap-4">
              <h2 className="text-lg font-semibold">
                Pantallas ({draft.screens.length})
              </h2>
              <ul className="space-y-2 text-sm">
                {draft.screens.map((screen) => (
                  <li
                    key={screen.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-100 pb-2 dark:border-zinc-900"
                  >
                    <div>
                      <span className="font-medium">{screen.name}</span>
                      <span className="ml-2 font-mono text-xs text-zinc-500">
                        {screen.route}
                      </span>
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {screen.purpose}
                      </p>
                    </div>
                    <span className="text-xs text-zinc-500">
                      {screen.rolesAllowed.join(", ")}
                    </span>
                  </li>
                ))}
              </ul>

              <h3 className="text-base font-semibold">
                Navegación ({draft.navigations.length})
              </h3>
              <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                {draft.navigations.map((edge) => {
                  const from = draft.screens.find(
                    (s) => s.id === edge.fromScreenId,
                  );
                  const to = draft.screens.find(
                    (s) => s.id === edge.toScreenId,
                  );
                  return (
                    <li key={edge.id}>
                      {from?.name ?? edge.fromScreenId} →{" "}
                      {to?.name ?? edge.toScreenId}{" "}
                      <span className="text-zinc-400">
                        ({edge.label} · {edge.trigger})
                      </span>
                    </li>
                  );
                })}
              </ul>

              <div>
                <h3 className="mb-2 text-base font-semibold">
                  Diagrama Mermaid
                </h3>
                <pre className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                  {mermaid}
                </pre>
              </div>
            </section>
          )}

          {tab === "mockups" && (
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold">
                Mockups ({draft.mockups.length})
              </h2>
              {draft.mockups.map((mockup) => {
                const open = expandedMockup === mockup.screenId;
                return (
                  <div
                    key={mockup.screenId}
                    className="border-b border-zinc-200 pb-3 dark:border-zinc-800"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMockup(open ? null : mockup.screenId)
                      }
                      className="flex w-full items-center justify-between text-left text-sm font-medium"
                    >
                      {mockup.title}
                      <span className="text-xs text-zinc-500">
                        {mockup.layout.length} bloques
                      </span>
                    </button>
                    {open && (
                      <div className="mt-3 space-y-3">
                        {mockup.layout.map((block) => (
                          <div
                            key={block.id}
                            className="rounded-lg border border-dashed border-zinc-300 px-3 py-2 dark:border-zinc-700"
                          >
                            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                              {block.type} · {block.label}
                            </p>
                            <ul className="mt-1 list-inside list-disc text-sm text-zinc-700 dark:text-zinc-300">
                              {block.contents.map((line) => (
                                <li key={`${block.id}-${line}`}>{line}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                        <div>
                          <p className="mb-1 text-sm font-medium">Estados</p>
                          <ul className="space-y-1 text-xs text-zinc-600 dark:text-zinc-400">
                            {mockup.states.map((state) => (
                              <li key={state.id}>
                                <strong>{state.name}</strong> —{" "}
                                {state.description}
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
          )}

          {tab === "matrix" && (
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-semibold">
                Matriz pantalla → acción → endpoint → rol (
                {draft.actionMatrix.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800">
                      <th className="py-2 pr-3 font-medium">Pantalla</th>
                      <th className="py-2 pr-3 font-medium">Acción</th>
                      <th className="py-2 pr-3 font-medium">Endpoint</th>
                      <th className="py-2 font-medium">Roles</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.actionMatrix.map((row) => {
                      const screen = draft.screens.find(
                        (s) => s.id === row.screenId,
                      );
                      return (
                        <tr
                          key={row.id}
                          className="border-b border-zinc-100 dark:border-zinc-900"
                        >
                          <td className="py-2 pr-3">
                            {screen?.name ?? row.screenId}
                          </td>
                          <td className="py-2 pr-3">{row.actionLabel}</td>
                          <td className="py-2 pr-3 font-mono text-xs">
                            {row.endpointMethod && row.endpointPath
                              ? `${row.endpointMethod} ${row.endpointPath}`
                              : "— (UI / navegación)"}
                          </td>
                          <td className="py-2 text-xs">
                            {row.rolesAllowed.join(", ")}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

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

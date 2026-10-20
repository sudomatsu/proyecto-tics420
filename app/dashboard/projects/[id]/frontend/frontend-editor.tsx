"use client";

import { Eye, LayoutTemplate, Sparkles, X } from "lucide-react";
import { AiBadge, useAiStatus } from "@/app/components/ui/ai-badge";
import { ClaudeModifications } from "@/app/components/ui/claude-modifications";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { StageHeader } from "@/app/components/ui/stage-header";
import { nextStepHref } from "@/lib/pipeline-next";
import { renderMockupHtml } from "@/lib/frontend/html-mockup";
import { toMermaidScreenMap } from "@/lib/frontend/mermaid";
import type { FrontendSpecDocument } from "@/lib/frontend/schema";
import {
  alertError,
  confirmGoToNextStep,
  toastError,
  toastSuccess,
  withLoading,
} from "@/lib/swal";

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


export function FrontendEditor({ projectId }: { projectId: string }) {
  const router = useRouter();
  const nextStep = nextStepHref(projectId, "frontend");
  const { configured: aiConfigured } = useAiStatus();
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
  const [previewScreenId, setPreviewScreenId] = useState<string | null>(null);
  const [previewBlobUrl, setPreviewBlobUrl] = useState<string | null>(null);
  const [designingHtml, setDesigningHtml] = useState<string | null>(null);
  const [modifications, setModifications] = useState("");
  const [mockupModifications, setMockupModifications] = useState("");

  const applyPayload = useCallback((data: Payload) => {
    setPayload(data);
    setDraft(data.document);
  }, []);

  const load = useCallback(async () => {
    try {
      await withLoading(
        {
          title: "Cargando frontend",
          text: "Obteniendo pantallas, mockups y matriz de acciones…",
        },
        async () => {
          const res = await fetch(`/api/projects/${projectId}/frontend`);
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? "No se pudo cargar el frontend");
          }
          applyPayload(body as Payload);
        },
      );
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

  const previewMockup = useMemo(() => {
    if (!draft || !previewScreenId) return null;
    return draft.mockups.find((m) => m.screenId === previewScreenId) ?? null;
  }, [draft, previewScreenId]);

  const previewScreen = useMemo(() => {
    if (!draft || !previewScreenId) return null;
    return draft.screens.find((s) => s.id === previewScreenId) ?? null;
  }, [draft, previewScreenId]);

  const previewHtml = useMemo(() => {
    if (!previewMockup) return "";
    if (previewMockup.htmlPreview?.includes("<")) {
      return previewMockup.htmlPreview;
    }
    return renderMockupHtml(previewMockup, previewScreen);
  }, [previewMockup, previewScreen]);

  useEffect(() => {
    if (!previewScreenId || !previewHtml) {
      setPreviewBlobUrl(null);
      return;
    }
    const blob = new Blob([previewHtml], {
      type: "text/html;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    setPreviewBlobUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [previewScreenId, previewHtml]);

  function openPreview(screenId: string) {
    setPreviewScreenId(screenId);
  }

  async function designMockupHtml(screenId: string, useClaude: boolean) {
    if (designingHtml || locked) return;
    setDesigningHtml(screenId);
    try {
      await withLoading(
        {
          title: useClaude
            ? "Diseñando mockup con Claude"
            : "Generando mockup HTML",
          text: useClaude
            ? "Creando una vista HTML realista de la pantalla. Puede tardar 15–45s."
            : "Armando el wireframe local…",
        },
        async () => {
          const res = await fetch(
            `/api/projects/${projectId}/frontend/mockup-html`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                screenId,
                useClaude,
                modifications: useClaude
                  ? mockupModifications.trim() || undefined
                  : undefined,
              }),
            },
          );
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? "No se pudo generar el HTML");
          }
          applyPayload(body as Payload);
          setPreviewScreenId(screenId);
        },
      );
      await toastSuccess(
        useClaude
          ? "Mockup HTML diseñado con Claude"
          : "Mockup HTML wireframe listo",
      );
    } catch (err) {
      await toastError(
        err instanceof Error ? err.message : "Error al generar el mockup",
      );
    } finally {
      setDesigningHtml(null);
    }
  }

  async function onGenerate() {
    if (generating) return;
    setGenerating(true);
    try {
      await withLoading(
        {
          title: "Generando frontend",
          text: "Pantallas, mockups y matriz acción→API. Puede tardar 20–50s.",
        },
        async () => {
          const res = await fetch(
            `/api/projects/${projectId}/frontend/generate`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                modifications: modifications.trim() || undefined,
              }),
            },
          );
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? "No se pudo generar");
          }
          applyPayload(body as Payload);
        },
      );
      await toastSuccess("Frontend generado");
    } catch (err) {
      await toastError(
        err instanceof Error ? err.message : "No se pudo generar",
      );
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
      if (
        nextStep &&
        (await confirmGoToNextStep({
          title: "Frontend aprobado",
          nextStepLabel: nextStep.label,
        }))
      ) {
        router.push(nextStep.href);
        return;
      }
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
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-200" />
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
    <div className="flex flex-col gap-6">
      <StageHeader
        projectId={projectId}
        title="Frontend del producto"
        description={`Mapa de pantallas, mockups y matriz acción→API→rol.${
          payload.frontendSpec
            ? ` Versión ${payload.frontendSpec.version}.`
            : " Aún no hay especificación."
        }`}
        status={payload.frontendSpec?.status}
        icon={LayoutTemplate}
        actions={<AiBadge />}
      />

      {(!payload.definitionReady ||
        !payload.dataModelApproved ||
        !payload.apiSpecApproved) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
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

      {aiConfigured && !locked ? (
        <ClaudeModifications
          value={modifications}
          onChange={setModifications}
          disabled={generating}
          placeholder="Ej: agrega pantalla Settings, home tipo dashboard, roles owner/editor…"
        />
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={generating || !canGenerate}
          onClick={() => void onGenerate()}
          className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {generating
            ? "Generando…"
            : `${payload.frontendSpec ? "Regenerar frontend" : "Generar frontend"}${aiConfigured ? " · Claude" : ""}`}
        </button>
        {payload.frontendSpec && !locked && (
          <button
            type="button"
            disabled={approving}
            onClick={() => void onApprove()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60"
          >
            {approving ? "Aprobando…" : "Aprobar frontend"}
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
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-60"
            />
          </label>

          <div className="flex flex-wrap gap-2 border-b border-zinc-200 pb-2">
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
                    : "text-zinc-600 hover:bg-zinc-100"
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
                    className="flex flex-wrap items-baseline justify-between gap-2 border-b border-zinc-100 pb-2"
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
              <ul className="space-y-1 text-xs text-zinc-600">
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
                <pre className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs">
                  {mermaid}
                </pre>
              </div>
            </section>
          )}

          {tab === "mockups" && (
            <section className="flex flex-col gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Mockups ({draft.mockups.length})
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Abre la vista previa HTML de cada pantalla. Con Claude puedes
                  generar un mockup visual más realista.
                </p>
                {aiConfigured && !locked ? (
                  <ClaudeModifications
                    className="mt-3"
                    value={mockupModifications}
                    onChange={setMockupModifications}
                    disabled={Boolean(designingHtml)}
                    placeholder="Ej: estilo más oscuro, tipografía grande, datos de ejemplo de restaurante…"
                  />
                ) : null}
              </div>
              <ul className="flex flex-col gap-3">
                {draft.mockups.map((mockup) => {
                  const open = expandedMockup === mockup.screenId;
                  const screen = draft.screens.find(
                    (s) => s.id === mockup.screenId,
                  );
                  const designing = designingHtml === mockup.screenId;
                  const hasHtml = Boolean(mockup.htmlPreview?.includes("<"));
                  return (
                    <li
                      key={mockup.screenId}
                      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedMockup(open ? null : mockup.screenId)
                          }
                          className="ui-focus min-w-0 flex-1 text-left"
                        >
                          <span className="block text-sm font-semibold text-slate-900">
                            {mockup.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            {screen?.route ?? "—"} · {mockup.layout.length}{" "}
                            bloques
                            {hasHtml ? " · HTML listo" : ""}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openPreview(mockup.screenId)}
                          className="ui-focus inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Vista previa
                        </button>
                        {!locked ? (
                          <button
                            type="button"
                            disabled={designing || !aiConfigured}
                            onClick={() =>
                              void designMockupHtml(mockup.screenId, true)
                            }
                            className="ui-focus inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-55"
                            title={
                              aiConfigured
                                ? "Generar HTML visual con Claude"
                                : "Configura ANTHROPIC_API_KEY"
                            }
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            {designing ? "Diseñando…" : "Diseñar con Claude"}
                          </button>
                        ) : null}
                      </div>
                      {open ? (
                        <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                          {mockup.layout.map((block) => (
                            <div
                              key={block.id}
                              className="rounded-xl border border-dashed border-slate-300 bg-white px-3 py-2"
                            >
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                                {block.type} · {block.label}
                              </p>
                              <ul className="mt-1 list-inside list-disc text-sm text-slate-700">
                                {block.contents.map((line) => (
                                  <li key={`${block.id}-${line}`}>{line}</li>
                                ))}
                              </ul>
                            </div>
                          ))}
                          <div>
                            <p className="mb-1 text-sm font-medium text-slate-800">
                              Estados
                            </p>
                            <ul className="space-y-1 text-xs text-slate-600">
                              {mockup.states.map((state) => (
                                <li key={state.id}>
                                  <strong>{state.name}</strong> —{" "}
                                  {state.description}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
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
                    <tr className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500">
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
                          className="border-b border-zinc-100"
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

      {previewScreenId && previewMockup ? (
        <div
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`Vista previa: ${previewMockup.title}`}
          onClick={() => setPreviewScreenId(null)}
        >
          <div
            className="flex h-[min(92vh,880px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">
                  {previewMockup.title}
                </p>
                <p className="text-xs text-slate-500">
                  {previewScreen?.route ?? "—"} · mockup HTML
                  {previewMockup.htmlPreview?.includes("<")
                    ? " guardado"
                    : " (wireframe local)"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!locked && aiConfigured ? (
                  <button
                    type="button"
                    disabled={designingHtml === previewScreenId}
                    onClick={() =>
                      void designMockupHtml(previewScreenId, true)
                    }
                    className="ui-focus inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-600 disabled:opacity-55"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {designingHtml === previewScreenId
                      ? "Diseñando…"
                      : "Mejorar con Claude"}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => setPreviewScreenId(null)}
                  className="ui-focus inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label="Cerrar vista previa"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 bg-slate-100 p-3">
              {previewBlobUrl ? (
                <iframe
                  key={previewBlobUrl}
                  title={`Mockup ${previewMockup.title}`}
                  src={previewBlobUrl}
                  sandbox="allow-same-origin"
                  className="block h-full min-h-[480px] w-full rounded-xl border border-slate-200 bg-white"
                />
              ) : (
                <div className="flex h-full min-h-[480px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white text-sm text-slate-500">
                  Preparando vista previa…
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

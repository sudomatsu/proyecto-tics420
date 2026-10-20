"use client";

import { Database } from "lucide-react";
import { AiBadge, useAiStatus } from "@/app/components/ui/ai-badge";
import { ClaudeModifications } from "@/app/components/ui/claude-modifications";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { StageHeader } from "@/app/components/ui/stage-header";
import { nextStepHref } from "@/lib/pipeline-next";
import {
  SQL_TYPES,
  type Cardinality,
  type DataEntity,
  type DataModelDocument,
  type DataRelation,
  type SqlType,
} from "@/lib/datamodel/schema";
import {
  alertError,
  confirmGoToNextStep,
  toastError,
  toastSuccess,
  withLoading,
} from "@/lib/swal";

type Payload = {
  dataModel: {
    id: string;
    status: "DRAFT" | "APPROVED";
    version: number;
  } | null;
  document: DataModelDocument | null;
  mermaid: string | null;
  definitionReady: boolean;
  definitionStatus: string | null;
};


export function DataModelEditor({ projectId }: { projectId: string }) {
  const router = useRouter();
  const nextStep = nextStepHref(projectId, "datamodel");
  const { configured: aiConfigured } = useAiStatus();
  const [payload, setPayload] = useState<Payload | null>(null);
  const [draft, setDraft] = useState<DataModelDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [modifications, setModifications] = useState("");
  const diagramRef = useRef<HTMLDivElement>(null);

  const applyPayload = useCallback((data: Payload) => {
    setPayload(data);
    setDraft(data.document);
  }, []);

  const load = useCallback(async () => {
    try {
      await withLoading(
        {
          title: "Cargando modelo de datos",
          text: "Obteniendo entidades, relaciones y diagrama…",
        },
        async () => {
          const res = await fetch(`/api/projects/${projectId}/datamodel`);
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? "No se pudo cargar el modelo");
          }
          applyPayload(body as Payload);
        },
      );
      setLoadError(null);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Error desconocido";
      setLoadError(message);
      await alertError("Error al cargar el modelo", message);
    } finally {
      setLoading(false);
    }
  }, [applyPayload, projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    async function renderDiagram() {
      if (!payload?.mermaid || !diagramRef.current) return;
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "neutral",
          securityLevel: "loose",
        });
        const id = `er-${projectId}-${payload.dataModel?.version ?? 0}`;
        const { svg } = await mermaid.render(id, payload.mermaid);
        if (!cancelled && diagramRef.current) {
          diagramRef.current.innerHTML = svg;
        }
      } catch {
        if (!cancelled && diagramRef.current) {
          diagramRef.current.textContent =
            "No se pudo renderizar el diagrama. Revisa entidades y relaciones.";
        }
      }
    }
    void renderDiagram();
    return () => {
      cancelled = true;
    };
  }, [payload?.mermaid, payload?.dataModel?.version, projectId]);

  const locked = payload?.dataModel?.status === "APPROVED";

  async function onGenerate() {
    if (generating) return;
    setGenerating(true);
    try {
      await withLoading(
        {
          title: "Generando modelo de datos",
          text: "Claude propone entidades y relaciones. Puede tardar 15–40s.",
        },
        async () => {
          const res = await fetch(
            `/api/projects/${projectId}/datamodel/generate`,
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
      await toastSuccess("Modelo generado");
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
    if (!payload?.dataModel || !draft || saving || locked) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/datamodel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          version: payload.dataModel.version,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo guardar");
        if (res.status === 409) await load();
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Modelo guardado");
    } finally {
      setSaving(false);
    }
  }

  async function onApprove() {
    if (approving || locked) return;
    setApproving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/datamodel/approve`, {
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
          title: "Modelo de datos aprobado",
          nextStepLabel: nextStep.label,
        }))
      ) {
        router.push(nextStep.href);
        return;
      }
      await toastSuccess("Modelo aprobado");
    } finally {
      setApproving(false);
    }
  }

  async function onReopen() {
    if (reopening || !locked) return;
    setReopening(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/datamodel/reopen`, {
        method: "POST",
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo reabrir");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Modelo reabierto");
    } finally {
      setReopening(false);
    }
  }

  function updateEntity(index: number, next: DataEntity) {
    if (!draft) return;
    const entities = [...draft.entities];
    entities[index] = next;
    setDraft({ ...draft, entities });
  }

  function updateRelation(index: number, next: DataRelation) {
    if (!draft) return;
    const relations = [...draft.relations];
    relations[index] = next;
    setDraft({ ...draft, relations });
  }

  if (loading) {
    return (
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-200" />
    );
  }

  if (!payload) {
    return (
      <p className="text-sm text-red-600">
        {loadError ?? "Modelo no disponible"}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        projectId={projectId}
        title="Modelo de datos"
        description={`Propuesta física coherente con la definición funcional.${
          payload.dataModel
            ? ` Versión ${payload.dataModel.version}.`
            : " Aún no hay modelo."
        }`}
        status={payload.dataModel?.status}
        icon={Database}
        actions={<AiBadge />}
      />

      {!payload.definitionReady && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          La definición debe estar{" "}
          <strong>READY</strong> (estado actual:{" "}
          {payload.definitionStatus ?? "sin definición"}).{" "}
          <Link
            href={`/dashboard/projects/${projectId}/definition`}
            className="font-semibold underline"
          >
            Ir al wizard de definición
          </Link>
        </div>
      )}

      {aiConfigured && !locked ? (
        <ClaudeModifications
          value={modifications}
          onChange={setModifications}
          disabled={generating}
          placeholder="Ej: agrega entidad Invoice, quita N:M innecesarias, User debe tener role…"
        />
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={
            generating || !payload.definitionReady || locked
          }
          onClick={() => void onGenerate()}
          className="rounded-xl bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {generating
            ? "Generando…"
            : `${payload.dataModel ? "Regenerar propuesta" : "Generar propuesta"}${aiConfigured ? " · Claude" : ""}`}
        </button>
        {payload.dataModel && !locked && (
          <button
            type="button"
            disabled={approving}
            onClick={() => void onApprove()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60"
          >
            {approving ? "Aprobando…" : "Aprobar modelo"}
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

      {draft && payload.dataModel && (
        <form onSubmit={onSave} className="flex flex-col gap-8">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Explicación general</span>
            <textarea
              value={draft.explanation}
              disabled={locked || saving}
              rows={4}
              onChange={(event) =>
                setDraft({ ...draft, explanation: event.target.value })
              }
              className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-60"
            />
          </label>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Diagrama ER</h2>
            <div
              ref={diagramRef}
              className="overflow-x-auto rounded-xl border border-zinc-200 bg-white p-4"
            />
          </section>

          <section className="flex flex-col gap-4">
            <h2 className="text-lg font-semibold">Entidades</h2>
            {draft.entities.map((entity, entityIndex) => (
              <div
                key={entity.id}
                className="flex flex-col gap-3 border-b border-zinc-200 pb-4"
              >
                <div className="grid gap-3 md:grid-cols-2">
                  <label className="flex flex-col gap-1 text-sm">
                    <span className="font-medium">Nombre</span>
                    <input
                      value={entity.name}
                      disabled={locked || saving}
                      onChange={(event) =>
                        updateEntity(entityIndex, {
                          ...entity,
                          name: event.target.value,
                        })
                      }
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-60"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-sm md:col-span-2">
                    <span className="font-medium">Justificación</span>
                    <textarea
                      value={entity.justification}
                      disabled={locked || saving}
                      rows={2}
                      onChange={(event) =>
                        updateEntity(entityIndex, {
                          ...entity,
                          justification: event.target.value,
                        })
                      }
                      className="rounded-xl border border-zinc-300 bg-white px-3 py-2 disabled:opacity-60"
                    />
                  </label>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-xs">
                    <thead>
                      <tr className="text-zinc-500">
                        <th className="py-1 pr-2">Atributo</th>
                        <th className="py-1 pr-2">Tipo</th>
                        <th className="py-1 pr-2">PK</th>
                        <th className="py-1 pr-2">FK</th>
                        <th className="py-1 pr-2">Req</th>
                        <th className="py-1 pr-2">Unique</th>
                        <th className="py-1 pr-2">Index</th>
                        <th className="py-1 pr-2">Ref entidad</th>
                        <th className="py-1">Ref attr</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entity.attributes.map((attr, attrIndex) => (
                        <tr key={`${entity.id}-${attr.name}-${attrIndex}`}>
                          <td className="py-1 pr-2">
                            <input
                              value={attr.name}
                              disabled={locked || saving}
                              onChange={(event) => {
                                const attributes = [...entity.attributes];
                                attributes[attrIndex] = {
                                  ...attr,
                                  name: event.target.value,
                                };
                                updateEntity(entityIndex, {
                                  ...entity,
                                  attributes,
                                });
                              }}
                              className="w-28 rounded border border-zinc-300 bg-white px-1 py-1"
                            />
                          </td>
                          <td className="py-1 pr-2">
                            <select
                              value={attr.type}
                              disabled={locked || saving}
                              onChange={(event) => {
                                const attributes = [...entity.attributes];
                                attributes[attrIndex] = {
                                  ...attr,
                                  type: event.target.value as SqlType,
                                };
                                updateEntity(entityIndex, {
                                  ...entity,
                                  attributes,
                                });
                              }}
                              className="rounded border border-zinc-300 bg-white px-1 py-1"
                            >
                              {SQL_TYPES.map((type) => (
                                <option key={type} value={type}>
                                  {type}
                                </option>
                              ))}
                            </select>
                          </td>
                          {(
                            [
                              ["isPk", attr.isPk],
                              ["isFk", attr.isFk],
                              ["required", attr.required],
                              ["unique", attr.unique],
                              ["indexed", attr.indexed],
                            ] as const
                          ).map(([key, value]) => (
                            <td key={key} className="py-1 pr-2">
                              <input
                                type="checkbox"
                                checked={value}
                                disabled={locked || saving}
                                onChange={(event) => {
                                  const attributes = [...entity.attributes];
                                  attributes[attrIndex] = {
                                    ...attr,
                                    [key]: event.target.checked,
                                  };
                                  updateEntity(entityIndex, {
                                    ...entity,
                                    attributes,
                                  });
                                }}
                              />
                            </td>
                          ))}
                          <td className="py-1 pr-2">
                            <input
                              value={attr.referencesEntity ?? ""}
                              disabled={locked || saving || !attr.isFk}
                              onChange={(event) => {
                                const attributes = [...entity.attributes];
                                attributes[attrIndex] = {
                                  ...attr,
                                  referencesEntity: event.target.value || undefined,
                                };
                                updateEntity(entityIndex, {
                                  ...entity,
                                  attributes,
                                });
                              }}
                              className="w-24 rounded border border-zinc-300 bg-white px-1 py-1"
                            />
                          </td>
                          <td className="py-1">
                            <input
                              value={attr.referencesAttr ?? ""}
                              disabled={locked || saving || !attr.isFk}
                              onChange={(event) => {
                                const attributes = [...entity.attributes];
                                attributes[attrIndex] = {
                                  ...attr,
                                  referencesAttr: event.target.value || undefined,
                                };
                                updateEntity(entityIndex, {
                                  ...entity,
                                  attributes,
                                });
                              }}
                              className="w-16 rounded border border-zinc-300 bg-white px-1 py-1"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-semibold">Relaciones</h2>
            {draft.relations.map((rel, index) => (
              <div
                key={rel.id}
                className="grid gap-2 border-b border-zinc-200 pb-3 md:grid-cols-4"
              >
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">Desde</span>
                  <select
                    value={rel.fromEntityId}
                    disabled={locked || saving}
                    onChange={(event) =>
                      updateRelation(index, {
                        ...rel,
                        fromEntityId: event.target.value,
                      })
                    }
                    className="rounded-xl border border-zinc-300 bg-white px-2 py-2"
                  >
                    {draft.entities.map((entity) => (
                      <option key={entity.id} value={entity.id}>
                        {entity.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">Hacia</span>
                  <select
                    value={rel.toEntityId}
                    disabled={locked || saving}
                    onChange={(event) =>
                      updateRelation(index, {
                        ...rel,
                        toEntityId: event.target.value,
                      })
                    }
                    className="rounded-xl border border-zinc-300 bg-white px-2 py-2"
                  >
                    {draft.entities.map((entity) => (
                      <option key={entity.id} value={entity.id}>
                        {entity.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">Cardinalidad</span>
                  <select
                    value={rel.cardinality}
                    disabled={locked || saving}
                    onChange={(event) =>
                      updateRelation(index, {
                        ...rel,
                        cardinality: event.target.value as Cardinality,
                      })
                    }
                    className="rounded-xl border border-zinc-300 bg-white px-2 py-2"
                  >
                    <option value="1:1">1:1</option>
                    <option value="1:N">1:N</option>
                    <option value="N:M">N:M</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">Etiqueta</span>
                  <input
                    value={rel.label}
                    disabled={locked || saving}
                    onChange={(event) =>
                      updateRelation(index, {
                        ...rel,
                        label: event.target.value,
                      })
                    }
                    className="rounded-xl border border-zinc-300 bg-white px-2 py-2"
                  />
                </label>
              </div>
            ))}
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

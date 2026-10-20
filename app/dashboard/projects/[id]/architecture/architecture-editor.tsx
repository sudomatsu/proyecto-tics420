"use client";

import { Boxes } from "lucide-react";
import { AiBadge, useAiStatus } from "@/app/components/ui/ai-badge";
import { ClaudeModifications } from "@/app/components/ui/claude-modifications";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { StageHeader } from "@/app/components/ui/stage-header";
import { nextStepHref } from "@/lib/pipeline-next";
import { toMermaidComponents } from "@/lib/architecture/mermaid";
import type {
  ArchitectureOptionId,
  ArchitectureSpecDocument,
} from "@/lib/architecture/schema";
import {
  alertError,
  confirmGoToNextStep,
  toastError,
  toastSuccess,
  withLoading,
} from "@/lib/swal";

type Payload = {
  architectureSpec: {
    id: string;
    status: "DRAFT" | "APPROVED";
    version: number;
  } | null;
  document: ArchitectureSpecDocument | null;
  definitionReady: boolean;
  definitionStatus: string | null;
  dataModelApproved: boolean;
  dataModelStatus: string | null;
  apiSpecApproved: boolean;
  apiSpecStatus: string | null;
  frontendApproved: boolean;
  frontendStatus: string | null;
};

type Tab = "catalog" | "stack" | "ops";


export function ArchitectureEditor({ projectId }: { projectId: string }) {
  const router = useRouter();
  const nextStep = nextStepHref(projectId, "architecture");
  const { configured: aiConfigured, architectureClaude } = useAiStatus();
  const [payload, setPayload] = useState<Payload | null>(null);
  const [draft, setDraft] = useState<ArchitectureSpecDocument | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("catalog");
  const [modifications, setModifications] = useState("");

  const applyPayload = useCallback((data: Payload) => {
    setPayload(data);
    setDraft(data.document);
  }, []);

  const load = useCallback(async () => {
    try {
      await withLoading(
        {
          title: "Cargando arquitectura",
          text: "Obteniendo catálogo, stack y seguridad…",
        },
        async () => {
          const res = await fetch(`/api/projects/${projectId}/architecture`);
          const body = await res.json();
          if (!res.ok) {
            throw new Error(
              body.error ?? "No se pudo cargar la arquitectura",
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
      await alertError("Error al cargar la arquitectura", message);
    } finally {
      setLoading(false);
    }
  }, [applyPayload, projectId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount
    void load();
  }, [load]);

  const locked = payload?.architectureSpec?.status === "APPROVED";
  const canGenerate =
    Boolean(
      payload?.definitionReady &&
        payload?.dataModelApproved &&
        payload?.apiSpecApproved &&
        payload?.frontendApproved,
    ) && !locked;

  const mermaid = useMemo(
    () => (draft ? toMermaidComponents(draft) : ""),
    [draft],
  );

  async function onGenerate() {
    if (generating) return;
    setGenerating(true);
    try {
      await withLoading(
        {
          title: "Generando arquitectura",
          text: "Catálogo, stack y seguridad. Puede tardar 15–40s.",
        },
        async () => {
          const res = await fetch(
            `/api/projects/${projectId}/architecture/generate`,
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
      await toastSuccess("Arquitectura generada");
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
    if (!payload?.architectureSpec || !draft || saving || locked) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/architecture`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          version: payload.architectureSpec.version,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo guardar");
        if (res.status === 409) await load();
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Arquitectura guardada");
    } finally {
      setSaving(false);
    }
  }

  async function onSelect(optionId: ArchitectureOptionId) {
    if (!payload?.architectureSpec || locked || saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/architecture`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selectedId: optionId,
          version: payload.architectureSpec.version,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo cambiar la selección");
        if (res.status === 409) await load();
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Arquitectura seleccionada");
    } finally {
      setSaving(false);
    }
  }

  async function onApprove() {
    if (approving || locked) return;
    setApproving(true);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/architecture/approve`,
        { method: "POST" },
      );
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo aprobar");
        return;
      }
      applyPayload(body as Payload);
      if (
        nextStep &&
        (await confirmGoToNextStep({
          title: "Arquitectura aprobada",
          nextStepLabel: nextStep.label,
        }))
      ) {
        router.push(nextStep.href);
        return;
      }
      await toastSuccess("Arquitectura aprobada");
    } finally {
      setApproving(false);
    }
  }

  async function onReopen() {
    if (reopening || !locked) return;
    setReopening(true);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/architecture/reopen`,
        { method: "POST" },
      );
      const body = await res.json();
      if (!res.ok) {
        await toastError(body.error ?? "No se pudo reabrir");
        return;
      }
      applyPayload(body as Payload);
      await toastSuccess("Arquitectura reabierta");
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
        {loadError ?? "Arquitectura no disponible"}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <StageHeader
        projectId={projectId}
        title="Arquitectura tecnológica"
        description={`Catálogo de 5 opciones, stack operable, observabilidad y seguridad.${
          payload.architectureSpec
            ? ` Versión ${payload.architectureSpec.version}.`
            : " Aún no hay especificación."
        }`}
        status={payload.architectureSpec?.status}
        icon={Boxes}
        actions={<AiBadge />}
      />

      {(!payload.definitionReady ||
        !payload.dataModelApproved ||
        !payload.apiSpecApproved ||
        !payload.frontendApproved) && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Se requiere definición READY, modelo APPROVED, API APPROVED y
          frontend APPROVED.{" "}
          <Link
            href={`/dashboard/projects/${projectId}/frontend`}
            className="font-semibold underline"
          >
            Frontend ({payload.frontendStatus ?? "n/d"})
          </Link>
        </div>
      )}

      {aiConfigured && architectureClaude && !locked ? (
        <ClaudeModifications
          value={modifications}
          onChange={setModifications}
          disabled={generating}
          placeholder="Ej: prefiero spa-api-pg, usa Redis, sin microservicios…"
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
            : `${payload.architectureSpec ? "Regenerar arquitectura" : "Generar arquitectura"}${architectureClaude ? " · Claude" : ""}`}
        </button>
        {payload.architectureSpec && !locked && (
          <button
            type="button"
            disabled={approving}
            onClick={() => void onApprove()}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold hover:bg-zinc-100 disabled:opacity-60"
          >
            {approving ? "Aprobando…" : "Aprobar arquitectura"}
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

      {draft && payload.architectureSpec && (
        <form onSubmit={onSave} className="flex flex-col gap-6">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Explicación / justificación</span>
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

          <div className="flex flex-wrap gap-2 border-b border-zinc-200 pb-2">
            {(
              [
                ["catalog", "Catálogo (5)"],
                ["stack", "Stack y ambientes"],
                ["ops", "Obs. y seguridad"],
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

          {tab === "catalog" && (
            <section className="flex flex-col gap-4">
              <p className="text-sm text-zinc-500">
                Seleccionada:{" "}
                <strong className="text-zinc-800">
                  {draft.catalog.find((o) => o.id === draft.selectedId)?.name ??
                    draft.selectedId}
                </strong>
              </p>
              {draft.catalog.map((option) => {
                const selected = option.id === draft.selectedId;
                return (
                  <div
                    key={option.id}
                    className={`rounded-xl border px-4 py-3 ${
                      selected
                        ? "border-teal-600 bg-teal-50/40"
                        : "border-zinc-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold">
                          {option.name}{" "}
                          <span className="text-xs font-normal text-zinc-500">
                            ({option.origin === "team" ? "equipo" : "base"}) ·
                            score {option.fitScore}
                          </span>
                        </h3>
                        <p className="mt-1 text-xs text-zinc-500">
                          {option.fitReason}
                        </p>
                      </div>
                      {!locked && !selected && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void onSelect(option.id)}
                          className="rounded-lg border border-zinc-300 px-3 py-1 text-xs font-semibold hover:bg-zinc-100"
                        >
                          Seleccionar
                        </button>
                      )}
                      {selected && (
                        <span className="text-xs font-semibold text-teal-700">
                          Recomendada / activa
                        </span>
                      )}
                    </div>
                    <dl className="mt-3 grid gap-2 text-xs text-zinc-600 md:grid-cols-2">
                      <div>
                        <dt className="font-medium text-zinc-800">
                          Persistencia
                        </dt>
                        <dd>{option.persistence}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-zinc-800">
                          Backend
                        </dt>
                        <dd>{option.backend}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-zinc-800">
                          Frontend
                        </dt>
                        <dd>{option.frontend}</dd>
                      </div>
                      <div>
                        <dt className="font-medium text-zinc-800">
                          Infra
                        </dt>
                        <dd>{option.infrastructure}</dd>
                      </div>
                    </dl>
                    <div className="mt-2 grid gap-2 text-xs md:grid-cols-2">
                      <div>
                        <p className="font-medium">Ventajas</p>
                        <ul className="list-inside list-disc text-zinc-600">
                          {option.pros.map((p) => (
                            <li key={p}>{p}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-medium">Límites</p>
                        <ul className="list-inside list-disc text-zinc-600">
                          {option.cons.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {tab === "stack" && (
            <section className="flex flex-col gap-4 text-sm">
              <dl className="grid gap-3 md:grid-cols-2">
                <div>
                  <dt className="font-medium">Persistencia</dt>
                  <dd className="text-zinc-600">
                    {draft.stack.persistence}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium">Backend</dt>
                  <dd className="text-zinc-600">
                    {draft.stack.backend}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium">Frontend</dt>
                  <dd className="text-zinc-600">
                    {draft.stack.frontend}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium">Comunicación</dt>
                  <dd className="text-zinc-600">
                    {draft.stack.communication}
                  </dd>
                </div>
              </dl>
              <div>
                <h3 className="font-semibold">Docker / contenedores</h3>
                <p className="mt-1 text-zinc-600">
                  {draft.stack.docker}
                </p>
              </div>
              <div>
                <h3 className="font-semibold">Ambientes</h3>
                <ul className="mt-2 space-y-2">
                  {draft.stack.environments.map((env) => (
                    <li key={env.name}>
                      <strong>{env.name}</strong> — {env.purpose}
                      <span className="block text-xs text-zinc-500">
                        {env.notes}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold">Variables de entorno (sin valores)</h3>
                <ul className="mt-2 space-y-1 text-xs">
                  {draft.stack.envVars.map((v) => (
                    <li key={v.name}>
                      <code>{v.name}</code>
                      {v.secret ? " · secreto" : ""} — {v.purpose} (
                      {v.environments.join(", ")})
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="mb-2 font-semibold">Componentes (Mermaid)</h3>
                <ul className="mb-2 space-y-1 text-xs text-zinc-600">
                  {draft.stack.components.map((c) => (
                    <li key={c.id}>
                      <strong>{c.name}</strong> — {c.role}
                    </li>
                  ))}
                </ul>
                <pre className="overflow-x-auto rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs">
                  {mermaid}
                </pre>
              </div>
            </section>
          )}

          {tab === "ops" && (
            <section className="flex flex-col gap-4 text-sm">
              <div>
                <h3 className="font-semibold">Observabilidad</h3>
                <dl className="mt-2 space-y-2 text-zinc-600">
                  <div>
                    <dt className="font-medium text-zinc-800">
                      Logging
                    </dt>
                    <dd>{draft.observability.logging}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-800">
                      Métricas
                    </dt>
                    <dd>{draft.observability.metrics}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-800">
                      Trazabilidad
                    </dt>
                    <dd>{draft.observability.tracing}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-800">
                      Monitoreo
                    </dt>
                    <dd>{draft.observability.monitoring}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-800">
                      Health checks
                    </dt>
                    <dd>
                      <ul className="list-inside list-disc">
                        {draft.observability.healthChecks.map((h) => (
                          <li key={h}>{h}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                </dl>
              </div>
              <div>
                <h3 className="font-semibold">Seguridad</h3>
                <dl className="mt-2 space-y-2 text-zinc-600">
                  <div>
                    <dt className="font-medium text-zinc-800">
                      Identidad
                    </dt>
                    <dd>{draft.security.identity}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-800">
                      Sesión / token
                    </dt>
                    <dd>{draft.security.sessionOrToken}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-800">
                      SSO
                    </dt>
                    <dd>{draft.security.sso}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-800">
                      Authz por proyecto
                    </dt>
                    <dd>{draft.security.projectAuthorization}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-zinc-800">
                      Amenazas
                    </dt>
                    <dd>
                      <ul className="list-inside list-disc">
                        {draft.security.threats.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </dd>
                  </div>
                </dl>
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

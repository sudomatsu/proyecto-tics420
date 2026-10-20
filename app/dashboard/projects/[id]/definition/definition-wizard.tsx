"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AiBadge, useAiStatus } from "@/app/components/ui/ai-badge";
import { ClaudeModifications } from "@/app/components/ui/claude-modifications";
import { StageHeader } from "@/app/components/ui/stage-header";
import { GuidedDefinitionForm } from "./guided-fields";
import type { DefinitionSections } from "@/lib/definition/schema";
import { nextStepHref } from "@/lib/pipeline-next";
import {
  alertError,
  confirmGoToNextStep,
  toastError,
  toastSuccess,
  withLoading,
} from "@/lib/swal";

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

export function DefinitionWizard({ projectId }: { projectId: string }) {
  const router = useRouter();
  const nextStep = nextStepHref(projectId, "definition");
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
  const [idea, setIdea] = useState("");
  const [modifications, setModifications] = useState("");
  const [assisting, setAssisting] = useState(false);
  const [claudeOpen, setClaudeOpen] = useState(true);
  const [blockerIndex, setBlockerIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<"left" | "right">("right");
  const { configured: aiConfigured } = useAiStatus();

  const applyPayload = useCallback((data: DefinitionResponse) => {
    setPayload(data);
    setDraft(data.sections);
  }, []);

  const load = useCallback(async () => {
    try {
      await withLoading(
        {
          title: "Cargando definición",
          text: "Obteniendo secciones, bloqueos y estado…",
        },
        async () => {
          const res = await fetch(`/api/projects/${projectId}/definition`);
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? "No se pudo cargar la definición");
          }
          applyPayload(body as DefinitionResponse);
        },
      );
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

  async function onAssistWithClaude() {
    if (!payload || assisting) return;
    if (aiConfigured === false) {
      await toastError(
        "Configura ANTHROPIC_API_KEY en .env.local para usar Claude.",
      );
      return;
    }
    if (idea.trim().length < 20) {
      await toastError("Escribe una idea de al menos 20 caracteres.");
      return;
    }
    setAssisting(true);
    try {
      await withLoading(
        {
          title: "Generando definición con Claude",
          text: "Estamos completando el wizard a partir de tu idea. Puede tardar 20–50s.",
        },
        async () => {
          const res = await fetch(
            `/api/projects/${projectId}/definition/assist`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                idea,
                version: payload.definition.version,
                modifications: modifications.trim() || undefined,
              }),
            },
          );
          const body = await res.json();
          if (!res.ok) {
            throw new Error(body.error ?? "Claude no pudo asistir");
          }
          applyPayload(body as DefinitionResponse);
        },
      );
      await toastSuccess("Definición generada con Claude. Revisa y guarda.");
    } catch (err) {
      await toastError(
        err instanceof Error ? err.message : "Claude no pudo asistir",
      );
    } finally {
      setAssisting(false);
    }
  }

  const openBlockers = useMemo(
    () => payload?.blockers.filter((b) => b.status === "OPEN") ?? [],
    [payload],
  );

  useEffect(() => {
    if (blockerIndex >= openBlockers.length) {
      setBlockerIndex(Math.max(0, openBlockers.length - 1));
    }
  }, [openBlockers.length, blockerIndex]);

  const currentBlocker = openBlockers[blockerIndex] ?? null;

  async function onSave() {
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
      if (
        nextStep &&
        (await confirmGoToNextStep({
          title: "Definición marcada como lista",
          nextStepLabel: nextStep.label,
        }))
      ) {
        router.push(nextStep.href);
        return;
      }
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
      <div className="h-48 animate-pulse rounded-2xl bg-zinc-200" />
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
    <div className="flex flex-col gap-6">
      <StageHeader
        projectId={projectId}
        title="Definición del producto"
        description={`Completa las secciones para convertir la idea en una definición usable. Versión ${payload.definition.version} · ${payload.evaluation.openBlockingCount} bloqueos abiertos`}
        status={payload.definition.status}
        icon={Sparkles}
        actions={<AiBadge />}
      />

      <section className="overflow-hidden rounded-2xl border border-teal-200 bg-teal-50/60 shadow-sm">
        <button
          type="button"
          onClick={() => setClaudeOpen((v) => !v)}
          className="ui-focus flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Sparkles className="h-4 w-4 text-teal-700" aria-hidden />
            Idea informal → Claude
          </span>
          <ChevronDown
            className={`h-4 w-4 text-slate-500 transition ${claudeOpen ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
        {claudeOpen ? (
          <div className="animate-fade-up border-t border-teal-200/70 px-4 pb-4 pt-3">
            <p className="text-sm text-slate-600">
              Pega tu idea y Claude completa el wizard. Después edita cada
              sección.
            </p>
            <textarea
              value={idea}
              onChange={(event) => setIdea(event.target.value)}
              disabled={assisting || saving}
              rows={3}
              placeholder="Ej: Una app para que equipos pequeños conviertan ideas en especificaciones…"
              className="ui-focus mt-3 w-full rounded-xl border border-teal-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 disabled:opacity-60"
            />
            <ClaudeModifications
              className="mt-3"
              value={modifications}
              onChange={setModifications}
              disabled={assisting || saving}
              placeholder="Ej: enfócate en B2B, excluye facturación, usuarios = founder y developer…"
            />
            <button
              type="button"
              disabled={assisting || saving || idea.trim().length < 20}
              onClick={() => void onAssistWithClaude()}
              className="ui-focus mt-3 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {assisting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generando con Claude…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generar con Claude
                </>
              )}
            </button>
          </div>
        ) : null}
      </section>

      <GuidedDefinitionForm
        draft={draft}
        setDraft={setDraft}
        saving={saving}
        completeness={payload.evaluation.completeness}
        onSaveSection={() => void onSave()}
      />

      <section className="overflow-hidden rounded-2xl border border-amber-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-amber-50/80 px-4 py-3">
          <div className="flex items-center gap-2">
            {openBlockers.length === 0 ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden />
            )}
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Preguntas bloqueantes
              </h2>
              <p className="text-xs text-slate-600">
                {openBlockers.length === 0
                  ? "Todo resuelto · puedes marcar la definición como lista"
                  : `Resuélvelas de una en una · ${openBlockers.length} pendientes`}
              </p>
            </div>
          </div>
          {openBlockers.length > 0 ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={blockerIndex <= 0}
                onClick={() => {
                  setSlideDir("left");
                  setBlockerIndex((i) => Math.max(0, i - 1));
                }}
                className="ui-focus inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-white text-slate-700 hover:bg-amber-50 disabled:opacity-40"
                aria-label="Pregunta anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[3.5rem] text-center text-xs font-bold tabular-nums text-amber-900">
                {blockerIndex + 1} / {openBlockers.length}
              </span>
              <button
                type="button"
                disabled={blockerIndex >= openBlockers.length - 1}
                onClick={() => {
                  setSlideDir("right");
                  setBlockerIndex((i) =>
                    Math.min(openBlockers.length - 1, i + 1),
                  );
                }}
                className="ui-focus inline-flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200 bg-white text-slate-700 hover:bg-amber-50 disabled:opacity-40"
                aria-label="Pregunta siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
        </div>

        {openBlockers.length === 0 ? (
          <div className="px-4 py-5">
            <p className="text-sm text-slate-600">
              No hay bloqueos abiertos. Las decisiones críticas están cubiertas.
            </p>
          </div>
        ) : currentBlocker ? (
          <div
            key={currentBlocker.id}
            className={`px-4 py-4 ${
              slideDir === "right"
                ? "animate-slide-in-right"
                : "animate-slide-in-left"
            }`}
          >
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                  currentBlocker.severity === "BLOCKING"
                    ? "bg-amber-100 text-amber-900"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {currentBlocker.severity === "BLOCKING"
                  ? "Bloqueante"
                  : "Abierta"}
              </span>
              <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                {currentBlocker.section}
              </span>
            </div>
            <p className="text-sm font-semibold leading-6 text-slate-900">
              {currentBlocker.question}
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              {currentBlocker.reason}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <input
                value={resolveAnswers[currentBlocker.id] ?? ""}
                onChange={(event) =>
                  setResolveAnswers((prev) => ({
                    ...prev,
                    [currentBlocker.id]: event.target.value,
                  }))
                }
                disabled={
                  resolvingId === currentBlocker.id || resolvingId !== null
                }
                placeholder="Tu respuesta para desbloquear…"
                className="ui-focus min-w-[220px] flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 disabled:opacity-60"
              />
              <button
                type="button"
                disabled={
                  resolvingId === currentBlocker.id || resolvingId !== null
                }
                onClick={() => void onResolve(currentBlocker.id)}
                className="ui-focus rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resolvingId === currentBlocker.id
                  ? "Resolviendo…"
                  : "Resolver"}
              </button>
            </div>
            <div className="mt-4 flex gap-1.5">
              {openBlockers.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  aria-label={`Ir a pregunta ${i + 1}`}
                  onClick={() => {
                    setSlideDir(i > blockerIndex ? "right" : "left");
                    setBlockerIndex(i);
                  }}
                  className={`h-1.5 flex-1 rounded-full transition ${
                    i === blockerIndex
                      ? "bg-amber-500"
                      : i < blockerIndex
                        ? "bg-amber-300"
                        : "bg-slate-200"
                  }`}
                />
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Cerrar etapa</h2>
          <p className="text-xs text-slate-500">
            Solo con bloqueantes resueltas.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={
              marking ||
              !payload.evaluation.canMarkReady ||
              payload.definition.status === "READY"
            }
            onClick={() => void onMarkReady()}
            className="ui-focus rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {payload.definition.status === "READY"
              ? "Ya está lista"
              : marking
                ? "Marcando…"
                : "Marcar lista"}
          </button>
          {payload.definition.status === "READY" && nextStep ? (
            <Link
              href={nextStep.href}
              className="ui-focus rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-600"
            >
              Siguiente paso: {nextStep.label} →
            </Link>
          ) : null}
        </div>
      </section>
    </div>
  );
}

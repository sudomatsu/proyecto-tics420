"use client";

import {
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  type LucideIcon,
  ListChecks,
  ShieldAlert,
  Target,
  Users,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  EDGE_CASE_LABELS,
  SECTION_STEPS,
  type DefinitionSectionId,
  type DefinitionSections,
  type EdgeCaseKey,
} from "@/lib/definition/schema";

export type GuidedField = {
  id: string;
  sectionId: DefinitionSectionId;
  title: string;
  help: string;
  placeholder: string;
  kind: "text" | "list" | "select";
  rows?: number;
  optional?: boolean;
};

const EDGE_KEYS = Object.keys(EDGE_CASE_LABELS) as EdgeCaseKey[];

export const GUIDED_FIELDS: GuidedField[] = [
  {
    id: "problema",
    sectionId: "problema",
    title: "¿Qué problema resuelves?",
    help: "Describe el dolor concreto del usuario. Evita hablar de features todavía.",
    placeholder: "Ej: Los equipos pierden contexto al pasar de una idea a una spec…",
    kind: "text",
    rows: 3,
  },
  {
    id: "contexto",
    sectionId: "problema",
    title: "¿En qué contexto ocurre?",
    help: "Industria, tamaño del equipo, o momento en el que aparece el problema.",
    placeholder: "Ej: Startups early-stage con 2–5 founders técnicos…",
    kind: "text",
    rows: 3,
  },
  {
    id: "situacionActual",
    sectionId: "problema",
    title: "¿Cómo lo resuelven hoy?",
    help: "Workarounds actuales: Notion, docs sueltos, llamadas, etc.",
    placeholder: "Ej: Documentan a mano en Notion y se pierde la trazabilidad…",
    kind: "text",
    rows: 3,
  },
  {
    id: "necesidad",
    sectionId: "problema",
    title: "¿Cuál es la necesidad (sin features)?",
    help: "Qué necesitan lograr, no cómo lo vas a construir.",
    placeholder: "Ej: Convertir una idea informal en una especificación accionable…",
    kind: "text",
    rows: 3,
  },
  {
    id: "featuresPropuestas",
    sectionId: "problema",
    title: "Features propuestas (opcional)",
    help: "Ideas de producto si ya las tienes. Sepáralas de la necesidad.",
    placeholder: "Ej: Wizard guiado, export Markdown, invitaciones…",
    kind: "text",
    rows: 3,
    optional: true,
  },
  {
    id: "resultadosEsperados",
    sectionId: "problema",
    title: "¿Cómo sabes que funcionó?",
    help: "Resultados observables / criterios de éxito.",
    placeholder: "Ej: El equipo puede exportar una spec consistente en < 1 hora…",
    kind: "text",
    rows: 3,
  },
  {
    id: "tiposUsuario",
    sectionId: "usuarios_mvp",
    title: "¿Quiénes usan el producto?",
    help: "Un tipo de usuario por línea (roles o perfiles).",
    placeholder: "Founder\nDeveloper\nProduct designer",
    kind: "list",
    rows: 4,
  },
  {
    id: "mvpIncluye",
    sectionId: "usuarios_mvp",
    title: "¿Qué entra en el MVP?",
    help: "Solo lo indispensable para la primera versión. Uno por línea.",
    placeholder: "Auth\nCrear proyecto\nDefinición guiada",
    kind: "list",
    rows: 4,
  },
  {
    id: "mvpExcluye",
    sectionId: "usuarios_mvp",
    title: "¿Qué queda fuera del MVP?",
    help: "Para evitar scope creep. Uno por línea.",
    placeholder: "Billing\nMobile app\nIntegraciones enterprise",
    kind: "list",
    rows: 3,
  },
  {
    id: "recorridoPrincipal",
    sectionId: "usuarios_mvp",
    title: "¿Cuál es el recorrido principal?",
    help: "El happy path de punta a punta en una o dos oraciones.",
    placeholder: "Crear cuenta → crear proyecto → definir → exportar Markdown…",
    kind: "text",
    rows: 3,
  },
  {
    id: "esMultiUsuario",
    sectionId: "usuarios_mvp",
    title: "¿Es multi-usuario con roles?",
    help: "Si varias personas comparten un proyecto con permisos distintos.",
    placeholder: "",
    kind: "select",
  },
  {
    id: "requisitosFuncionales",
    sectionId: "requisitos",
    title: "Requisitos funcionales",
    help: "Qué debe poder hacer el sistema. Uno por línea.",
    placeholder: "Invitar colaboradores\nAprobar modelo de datos\nExportar Markdown",
    kind: "list",
    rows: 4,
  },
  {
    id: "reglasNegocio",
    sectionId: "requisitos",
    title: "Reglas de negocio",
    help: "Restricciones de dominio (quién puede qué, cuándo).",
    placeholder: "Solo OWNER invita\nNo exportar si hay bloqueos abiertos",
    kind: "list",
    rows: 3,
  },
  {
    id: "restricciones",
    sectionId: "requisitos",
    title: "Restricciones técnicas",
    help: "Límites de stack, tiempo, presupuesto o plataforma.",
    placeholder: "Next.js + Postgres\nDeploy en Vercel\nMVP en 8 semanas",
    kind: "list",
    rows: 3,
  },
  {
    id: "integraciones",
    sectionId: "requisitos",
    title: "Integraciones externas",
    help: "Servicios de terceros. Si no hay, escribe “Ninguna”.",
    placeholder: "Clerk\nAnthropic Claude\nAiven Postgres",
    kind: "list",
    rows: 3,
  },
  {
    id: "seguridad",
    sectionId: "requisitos",
    title: "Seguridad",
    help: "Auth, privacidad, anti-IDOR, secretos, etc.",
    placeholder: "Auth con Clerk\nProyectos privados por defecto\nRBAC por rol",
    kind: "list",
    rows: 3,
  },
  ...EDGE_KEYS.map(
    (key): GuidedField => ({
      id: `borde_${key}`,
      sectionId: "casos_borde",
      title: EDGE_CASE_LABELS[key],
      help: "Describe qué muestra o hace el sistema en este caso.",
      placeholder: "Ej: Mostrar mensaje claro y opción de reintento…",
      kind: "text",
      rows: 3,
    }),
  ),
];

const SECTION_ICONS: Record<DefinitionSectionId, LucideIcon> = {
  problema: Target,
  usuarios_mvp: Users,
  requisitos: ListChecks,
  casos_borde: ShieldAlert,
};

function listToText(values: string[]) {
  return values.join("\n");
}

function textToList(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function getFieldValue(draft: DefinitionSections, field: GuidedField): string {
  switch (field.id) {
    case "problema":
      return draft.problema;
    case "contexto":
      return draft.contexto;
    case "situacionActual":
      return draft.situacionActual;
    case "necesidad":
      return draft.necesidad;
    case "featuresPropuestas":
      return draft.featuresPropuestas;
    case "resultadosEsperados":
      return draft.resultadosEsperados;
    case "tiposUsuario":
      return listToText(draft.tiposUsuario);
    case "mvpIncluye":
      return listToText(draft.mvpIncluye);
    case "mvpExcluye":
      return listToText(draft.mvpExcluye);
    case "recorridoPrincipal":
      return draft.recorridoPrincipal;
    case "esMultiUsuario":
      return draft.esMultiUsuario;
    case "requisitosFuncionales":
      return listToText(draft.requisitosFuncionales);
    case "reglasNegocio":
      return listToText(draft.reglasNegocio);
    case "restricciones":
      return listToText(draft.restricciones);
    case "integraciones":
      return listToText(draft.integraciones);
    case "seguridad":
      return listToText(draft.seguridad);
    default: {
      if (field.id.startsWith("borde_")) {
        const key = field.id.replace("borde_", "") as EdgeCaseKey;
        return draft.casosBorde[key] ?? "";
      }
      return "";
    }
  }
}

function setFieldValue(
  draft: DefinitionSections,
  field: GuidedField,
  value: string,
): DefinitionSections {
  switch (field.id) {
    case "problema":
      return { ...draft, problema: value };
    case "contexto":
      return { ...draft, contexto: value };
    case "situacionActual":
      return { ...draft, situacionActual: value };
    case "necesidad":
      return { ...draft, necesidad: value };
    case "featuresPropuestas":
      return { ...draft, featuresPropuestas: value };
    case "resultadosEsperados":
      return { ...draft, resultadosEsperados: value };
    case "tiposUsuario":
      return { ...draft, tiposUsuario: textToList(value) };
    case "mvpIncluye":
      return { ...draft, mvpIncluye: textToList(value) };
    case "mvpExcluye":
      return { ...draft, mvpExcluye: textToList(value) };
    case "recorridoPrincipal":
      return { ...draft, recorridoPrincipal: value };
    case "esMultiUsuario":
      return {
        ...draft,
        esMultiUsuario: value as "" | "si" | "no",
      };
    case "requisitosFuncionales":
      return { ...draft, requisitosFuncionales: textToList(value) };
    case "reglasNegocio":
      return { ...draft, reglasNegocio: textToList(value) };
    case "restricciones":
      return { ...draft, restricciones: textToList(value) };
    case "integraciones":
      return { ...draft, integraciones: textToList(value) };
    case "seguridad":
      return { ...draft, seguridad: textToList(value) };
    default: {
      if (field.id.startsWith("borde_")) {
        const key = field.id.replace("borde_", "") as EdgeCaseKey;
        return {
          ...draft,
          casosBorde: { ...draft.casosBorde, [key]: value },
        };
      }
      return draft;
    }
  }
}

function isFilled(draft: DefinitionSections, field: GuidedField) {
  if (field.optional) return true;
  const value = getFieldValue(draft, field).trim();
  return value.length > 0;
}

export function GuidedDefinitionForm({
  draft,
  setDraft,
  saving,
  onSaveSection,
  completeness,
}: {
  draft: DefinitionSections;
  setDraft: (next: DefinitionSections) => void;
  saving: boolean;
  onSaveSection: () => void;
  completeness: { id: string; complete: boolean }[];
}) {
  const [fieldIndex, setFieldIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<"left" | "right">("right");

  const field = GUIDED_FIELDS[fieldIndex] ?? GUIDED_FIELDS[0]!;
  const sectionMeta = SECTION_STEPS.find((s) => s.id === field.sectionId)!;
  const SectionIcon = SECTION_ICONS[field.sectionId];

  const sectionFields = useMemo(
    () => GUIDED_FIELDS.filter((f) => f.sectionId === field.sectionId),
    [field.sectionId],
  );
  const indexInSection = sectionFields.findIndex((f) => f.id === field.id);

  useEffect(() => {
    if (fieldIndex > GUIDED_FIELDS.length - 1) {
      setFieldIndex(GUIDED_FIELDS.length - 1);
    }
  }, [fieldIndex]);

  function goTo(index: number, dir: "left" | "right") {
    setSlideDir(dir);
    setFieldIndex(Math.max(0, Math.min(GUIDED_FIELDS.length - 1, index)));
  }

  function goToSection(sectionId: DefinitionSectionId) {
    const idx = GUIDED_FIELDS.findIndex((f) => f.sectionId === sectionId);
    if (idx >= 0) {
      setSlideDir(idx > fieldIndex ? "right" : "left");
      setFieldIndex(idx);
    }
  }

  const filledCount = GUIDED_FIELDS.filter((f) => isFilled(draft, f)).length;
  const progress = Math.round((filledCount / GUIDED_FIELDS.length) * 100);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-700">
            Definición guiada
          </p>
          <p className="text-xs font-medium text-slate-500">
            {filledCount}/{GUIDED_FIELDS.length} campos · {progress}%
          </p>
        </div>
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <ol className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {SECTION_STEPS.map((section, i) => {
            const Icon = SECTION_ICONS[section.id];
            const active = section.id === field.sectionId;
            const complete = completeness.find((c) => c.id === section.id)
              ?.complete;
            return (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => goToSection(section.id)}
                  className={`ui-focus flex w-full items-start gap-2 rounded-xl px-3 py-2.5 text-left transition ${
                    active
                      ? "bg-teal-600 text-white shadow-sm"
                      : complete
                        ? "bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                        : "bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                      active
                        ? "bg-white/20"
                        : complete
                          ? "bg-emerald-600 text-white"
                          : "bg-white text-slate-500 ring-1 ring-slate-200"
                    }`}
                  >
                    {complete && !active ? (
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                    ) : (
                      <Icon className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wide opacity-70">
                      {i + 1}/4
                    </span>
                    <span className="block truncate text-sm font-semibold leading-tight">
                      {section.title}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/80 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-100 text-teal-800">
              <SectionIcon className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {sectionMeta.title}
              </p>
              <p className="text-xs text-slate-500">
                Campo {indexInSection + 1} de {sectionFields.length} en esta
                sección
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={fieldIndex <= 0 || saving}
              onClick={() => goTo(fieldIndex - 1, "left")}
              className="ui-focus inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Campo anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[4rem] text-center text-xs font-bold tabular-nums text-slate-600">
              {fieldIndex + 1}/{GUIDED_FIELDS.length}
            </span>
            <button
              type="button"
              disabled={fieldIndex >= GUIDED_FIELDS.length - 1 || saving}
              onClick={() => goTo(fieldIndex + 1, "right")}
              className="ui-focus inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Campo siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          key={field.id}
          className={`px-4 py-5 ${
            slideDir === "right"
              ? "animate-slide-in-right"
              : "animate-slide-in-left"
          }`}
        >
          <div className="mb-3 flex flex-wrap items-center gap-2">
            {field.optional ? (
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
                Opcional
              </span>
            ) : (
              <span className="rounded-md bg-teal-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-teal-800">
                Requerido
              </span>
            )}
            {isFilled(draft, field) ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                <Check className="h-3 w-3" /> Completo
              </span>
            ) : null}
          </div>

          <h3 className="text-lg font-semibold text-slate-900">{field.title}</h3>
          <p className="mt-2 flex gap-2 rounded-xl bg-sky-50 px-3 py-2.5 text-sm leading-6 text-sky-950">
            <CircleHelp className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
            <span>{field.help}</span>
          </p>

          <div className="mt-4">
            {field.kind === "select" ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  {
                    value: "si",
                    label: "Sí, multi-usuario",
                    desc: "Hay roles y colaboración en el mismo proyecto",
                  },
                  {
                    value: "no",
                    label: "No, un usuario principal",
                    desc: "Uso individual o sin roles diferenciados",
                  },
                ].map((opt) => {
                  const selected = draft.esMultiUsuario === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        setDraft(
                          setFieldValue(draft, field, opt.value),
                        )
                      }
                      className={`ui-focus rounded-xl border px-4 py-3 text-left transition ${
                        selected
                          ? "border-teal-400 bg-teal-50 ring-1 ring-teal-300"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <p className="text-sm font-semibold text-slate-900">
                        {opt.label}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <textarea
                value={getFieldValue(draft, field)}
                rows={field.rows ?? 3}
                disabled={saving}
                placeholder={field.placeholder}
                onChange={(event) =>
                  setDraft(setFieldValue(draft, field, event.target.value))
                }
                className="ui-focus w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm leading-6 text-slate-900 placeholder:text-slate-400 disabled:opacity-60"
              />
            )}
            {field.kind === "list" ? (
              <p className="mt-1.5 text-xs text-slate-500">
                Escribe un ítem por línea.
              </p>
            ) : null}
          </div>

          <div className="mt-4 flex gap-1.5">
            {sectionFields.map((f, i) => (
              <button
                key={f.id}
                type="button"
                aria-label={`Ir a ${f.title}`}
                onClick={() =>
                  goTo(
                    GUIDED_FIELDS.findIndex((x) => x.id === f.id),
                    i > indexInSection ? "right" : "left",
                  )
                }
                className={`h-1.5 flex-1 rounded-full transition ${
                  i === indexInSection
                    ? "bg-teal-500"
                    : isFilled(draft, f)
                      ? "bg-emerald-400"
                      : "bg-slate-200"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3">
          <button
            type="button"
            disabled={fieldIndex <= 0 || saving}
            onClick={() => goTo(fieldIndex - 1, "left")}
            className="ui-focus inline-flex items-center gap-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
            Anterior
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={onSaveSection}
            className="ui-focus rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            {saving ? "Guardando…" : "Guardar avance"}
          </button>
          <button
            type="button"
            disabled={fieldIndex >= GUIDED_FIELDS.length - 1 || saving}
            onClick={() => goTo(fieldIndex + 1, "right")}
            className="ui-focus inline-flex items-center gap-1 rounded-xl bg-teal-600 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-40"
          >
            Siguiente
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

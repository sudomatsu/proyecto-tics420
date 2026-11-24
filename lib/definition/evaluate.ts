import {
  EDGE_CASE_LABELS,
  type DefinitionSections,
  type EdgeCaseKey,
  hasItems,
  isNonEmpty,
  isSubstantial,
  normalizeSections,
} from "./schema";

export type EvaluatedBlocker = {
  code: string;
  section: string;
  question: string;
  reason: string;
  severity: "BLOCKING" | "OPEN";
};

export type SectionCompleteness = {
  id: string;
  complete: boolean;
  missing: string[];
};

export type EvaluationResult = {
  sections: DefinitionSections;
  completeness: SectionCompleteness[];
  blockers: EvaluatedBlocker[];
  openBlockingCount: number;
  canMarkReady: boolean;
  suggestedStatus: "DRAFT" | "BLOCKED" | "READY";
};

const EDGE_KEYS = Object.keys(EDGE_CASE_LABELS) as EdgeCaseKey[];

export function evaluateDefinition(
  raw: Partial<DefinitionSections> | null | undefined,
): EvaluationResult {
  const sections = normalizeSections(raw);
  const blockers: EvaluatedBlocker[] = [];

  if (!isNonEmpty(sections.problema)) {
    blockers.push({
      code: "problema_vacio",
      section: "problema",
      question: "¿Cuál es el problema concreto que se quiere resolver?",
      reason:
        "Sin un problema claro no se puede distinguir la necesidad de un listado de features.",
      severity: "BLOCKING",
    });
  } else if (!isSubstantial(sections.problema)) {
    blockers.push({
      code: "problema_vago",
      section: "problema",
      question:
        "¿Puedes concretar el problema (quién lo sufre, con qué frecuencia y qué impacto tiene)?",
      reason:
        "Un problema de una o dos palabras deja decisiones críticas implícitas para una IA externa.",
      severity: "BLOCKING",
    });
  }

  if (!isNonEmpty(sections.contexto)) {
    blockers.push({
      code: "contexto_vacio",
      section: "problema",
      question: "¿En qué contexto ocurre el problema?",
      reason:
        "El contexto define usuarios, restricciones y el entorno donde vive la solución.",
      severity: "BLOCKING",
    });
  } else if (!isSubstantial(sections.contexto, 16)) {
    blockers.push({
      code: "contexto_vago",
      section: "problema",
      question:
        "¿En qué entorno concreto ocurre (empresa, curso, marketplace, etc.)?",
      reason:
        "Un contexto demasiado corto deja ambigüedades sobre restricciones y actores.",
      severity: "BLOCKING",
    });
  }

  if (!isNonEmpty(sections.situacionActual)) {
    blockers.push({
      code: "situacion_actual_vacia",
      section: "problema",
      question: "¿Cómo se resuelve hoy la situación (aunque sea de forma precaria)?",
      reason:
        "La situación actual permite medir la mejora esperada y evitar reinventar lo existente.",
      severity: "OPEN",
    });
  }

  if (!isNonEmpty(sections.necesidad)) {
    blockers.push({
      code: "necesidad_vacia",
      section: "problema",
      question:
        "¿Cuál es la necesidad de fondo (no la lista de pantallas o features)?",
      reason:
        "Si solo hay features propuestas sin necesidad, el alcance tenderá a inflarse sin criterio.",
      severity: "BLOCKING",
    });
  } else if (!isSubstantial(sections.necesidad)) {
    blockers.push({
      code: "necesidad_vaga",
      section: "problema",
      question:
        "¿Qué cambio de comportamiento o resultado de negocio debe lograr el producto?",
      reason:
        "La necesidad debe ser explícita; si no, el MVP y la API se inventan sin criterio.",
      severity: "BLOCKING",
    });
  }

  if (!isNonEmpty(sections.resultadosEsperados)) {
    blockers.push({
      code: "resultados_vacios",
      section: "problema",
      question:
        "¿Qué resultados permitirían afirmar que el producto cumple su propósito?",
      reason:
        "Sin resultados evaluables no se puede validar el éxito del producto ni del MVP.",
      severity: "BLOCKING",
    });
  } else if (!isSubstantial(sections.resultadosEsperados, 16)) {
    blockers.push({
      code: "resultados_vagos",
      section: "problema",
      question:
        "¿Qué evidencia concreta (métrica, artefacto o comportamiento) prueba el éxito?",
      reason:
        "Resultados vagos impiden evaluar si la especificación exportada es suficiente.",
      severity: "BLOCKING",
    });
  }

  if (!hasItems(sections.tiposUsuario)) {
    blockers.push({
      code: "usuarios_vacios",
      section: "usuarios_mvp",
      question: "¿Quiénes son los tipos de usuarios objetivo?",
      reason:
        "Los tipos de usuario impactan permisos, datos, pantallas y recorridos.",
      severity: "BLOCKING",
    });
  }

  if (!hasItems(sections.mvpIncluye)) {
    blockers.push({
      code: "mvp_incluye_vacio",
      section: "usuarios_mvp",
      question: "¿Qué funcionalidades entran en el MVP?",
      reason:
        "Sin un MVP explícito no se puede derivar un conjunto mínimo de datos y pantallas.",
      severity: "BLOCKING",
    });
  }

  if (!hasItems(sections.mvpExcluye)) {
    blockers.push({
      code: "mvp_excluye_vacio",
      section: "usuarios_mvp",
      question: "¿Qué queda explícitamente fuera del MVP?",
      reason:
        "Declarar exclusiones evita que el alcance se expanda de forma implícita.",
      severity: "OPEN",
    });
  }

  if (!isNonEmpty(sections.recorridoPrincipal)) {
    blockers.push({
      code: "recorrido_vacio",
      section: "usuarios_mvp",
      question: "¿Cuál es el recorrido principal que entrega el valor del producto?",
      reason:
        "El recorrido principal determina qué endpoints, datos y pantallas son indispensables.",
      severity: "BLOCKING",
    });
  } else if (!isSubstantial(sections.recorridoPrincipal, 20)) {
    blockers.push({
      code: "recorrido_vago",
      section: "usuarios_mvp",
      question:
        "¿Puedes describir el recorrido paso a paso (quién hace qué, desde entrada hasta valor)?",
      reason:
        "Un recorrido implícito deja pantallas y endpoints a interpretación de la IA externa.",
      severity: "BLOCKING",
    });
  }

  if (!sections.esMultiUsuario) {
    blockers.push({
      code: "multi_usuario_indefinido",
      section: "usuarios_mvp",
      question: "¿El producto es multi-usuario con roles o permisos diferenciados?",
      reason:
        "Esta decisión cambia el modelo de datos, la autorización del backend y la UI.",
      severity: "BLOCKING",
    });
  }

  if (!hasItems(sections.requisitosFuncionales)) {
    blockers.push({
      code: "requisitos_vacios",
      section: "requisitos",
      question: "¿Cuáles son los requisitos funcionales principales del MVP?",
      reason:
        "Sin requisitos no se pueden diseñar servicios ni contratos de API coherentes.",
      severity: "BLOCKING",
    });
  }

  if (!hasItems(sections.seguridad)) {
    blockers.push({
      code: "seguridad_vacia",
      section: "requisitos",
      question: "¿Qué condiciones de seguridad y autenticación/autorización aplican?",
      reason:
        "La seguridad condiciona arquitectura, endpoints y quién puede ver cada recurso.",
      severity: "BLOCKING",
    });
  }

  if (!hasItems(sections.reglasNegocio)) {
    blockers.push({
      code: "reglas_vacias",
      section: "requisitos",
      question: "¿Hay reglas de negocio que limiten o condicionen el comportamiento?",
      reason:
        "Puede quedar abierto temporalmente, pero conviene registrarlas antes del diseño de datos.",
      severity: "OPEN",
    });
  }

  for (const key of EDGE_KEYS) {
    if (!isNonEmpty(sections.casosBorde[key])) {
      blockers.push({
        code: `borde_${key}`,
        section: "casos_borde",
        question: `¿Qué ocurre cuando: ${EDGE_CASE_LABELS[key].toLowerCase()}?`,
        reason:
          "Los casos de borde deben quedar definidos para no inventar comportamiento en etapas posteriores.",
        severity: "BLOCKING",
      });
    }
  }

  const completeness: SectionCompleteness[] = [
    {
      id: "problema",
      complete:
        isNonEmpty(sections.problema) &&
        isNonEmpty(sections.contexto) &&
        isNonEmpty(sections.necesidad) &&
        isNonEmpty(sections.resultadosEsperados),
      missing: blockers
        .filter((b) => b.section === "problema" && b.severity === "BLOCKING")
        .map((b) => b.code),
    },
    {
      id: "usuarios_mvp",
      complete:
        hasItems(sections.tiposUsuario) &&
        hasItems(sections.mvpIncluye) &&
        isNonEmpty(sections.recorridoPrincipal) &&
        Boolean(sections.esMultiUsuario),
      missing: blockers
        .filter(
          (b) => b.section === "usuarios_mvp" && b.severity === "BLOCKING",
        )
        .map((b) => b.code),
    },
    {
      id: "requisitos",
      complete:
        hasItems(sections.requisitosFuncionales) &&
        hasItems(sections.seguridad),
      missing: blockers
        .filter((b) => b.section === "requisitos" && b.severity === "BLOCKING")
        .map((b) => b.code),
    },
    {
      id: "casos_borde",
      complete: EDGE_KEYS.every((key) => isNonEmpty(sections.casosBorde[key])),
      missing: blockers
        .filter((b) => b.section === "casos_borde" && b.severity === "BLOCKING")
        .map((b) => b.code),
    },
  ];

  const openBlockingCount = blockers.filter(
    (b) => b.severity === "BLOCKING",
  ).length;
  const canMarkReady = openBlockingCount === 0;
  const suggestedStatus: EvaluationResult["suggestedStatus"] = canMarkReady
    ? "DRAFT"
    : "BLOCKED";

  return {
    sections,
    completeness,
    blockers,
    openBlockingCount,
    canMarkReady,
    suggestedStatus,
  };
}

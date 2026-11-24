export type DefinitionSectionId =
  | "problema"
  | "usuarios_mvp"
  | "requisitos"
  | "casos_borde";

export type EdgeCaseKey =
  | "faltaInformacion"
  | "accionFallida"
  | "permisosInsuficientes"
  | "recursoInexistente"
  | "datosInvalidos"
  | "dependenciaExterna";

export type DefinitionSections = {
  problema: string;
  contexto: string;
  situacionActual: string;
  necesidad: string;
  featuresPropuestas: string;
  resultadosEsperados: string;
  tiposUsuario: string[];
  mvpIncluye: string[];
  mvpExcluye: string[];
  recorridoPrincipal: string;
  esMultiUsuario: "" | "si" | "no";
  requisitosFuncionales: string[];
  reglasNegocio: string[];
  restricciones: string[];
  integraciones: string[];
  seguridad: string[];
  casosBorde: Partial<Record<EdgeCaseKey, string>>;
};

export const EMPTY_SECTIONS: DefinitionSections = {
  problema: "",
  contexto: "",
  situacionActual: "",
  necesidad: "",
  featuresPropuestas: "",
  resultadosEsperados: "",
  tiposUsuario: [],
  mvpIncluye: [],
  mvpExcluye: [],
  recorridoPrincipal: "",
  esMultiUsuario: "",
  requisitosFuncionales: [],
  reglasNegocio: [],
  restricciones: [],
  integraciones: [],
  seguridad: [],
  casosBorde: {},
};

export const EDGE_CASE_LABELS: Record<EdgeCaseKey, string> = {
  faltaInformacion: "Falta información necesaria",
  accionFallida: "Una acción no puede completarse",
  permisosInsuficientes: "Usuario sin permisos suficientes",
  recursoInexistente: "Recurso solicitado no existe",
  datosInvalidos: "Datos de entrada inválidos",
  dependenciaExterna: "Dependencia externa no disponible",
};

export const SECTION_STEPS: {
  id: DefinitionSectionId;
  title: string;
  description: string;
}[] = [
  {
    id: "problema",
    title: "Problema y resultados",
    description:
      "Necesidad real, contexto y qué permite afirmar que el producto cumple su propósito.",
  },
  {
    id: "usuarios_mvp",
    title: "Usuarios y MVP",
    description:
      "Quiénes usan la solución, alcance de la primera versión y recorrido principal.",
  },
  {
    id: "requisitos",
    title: "Requisitos y restricciones",
    description:
      "Funcionalidades, reglas de negocio, integraciones, restricciones y seguridad.",
  },
  {
    id: "casos_borde",
    title: "Casos de borde",
    description:
      "Qué ocurre en fallos, permisos, datos inválidos y dependencias caídas.",
  },
];

export function isNonEmpty(value: string | undefined | null) {
  return Boolean(value && value.trim().length > 0);
}

/** Texto usable para evaluación: evita placeholders de 1–2 palabras. */
export function isSubstantial(
  value: string | undefined | null,
  minChars = 24,
) {
  const t = value?.trim() ?? "";
  return t.length >= minChars;
}

export function hasItems(values: string[] | undefined | null) {
  return Boolean(values?.some((item) => isNonEmpty(item)));
}

export function normalizeSections(
  input: Partial<DefinitionSections> | null | undefined,
): DefinitionSections {
  const base = { ...EMPTY_SECTIONS, ...(input ?? {}) };
  return {
    ...base,
    tiposUsuario: normalizeList(base.tiposUsuario),
    mvpIncluye: normalizeList(base.mvpIncluye),
    mvpExcluye: normalizeList(base.mvpExcluye),
    requisitosFuncionales: normalizeList(base.requisitosFuncionales),
    reglasNegocio: normalizeList(base.reglasNegocio),
    restricciones: normalizeList(base.restricciones),
    integraciones: normalizeList(base.integraciones),
    seguridad: normalizeList(base.seguridad),
    casosBorde: { ...(base.casosBorde ?? {}) },
    esMultiUsuario:
      base.esMultiUsuario === "si" || base.esMultiUsuario === "no"
        ? base.esMultiUsuario
        : "",
  };
}

function normalizeList(values: string[] | undefined) {
  return (values ?? []).map((item) => item.trim()).filter(Boolean);
}

export function mergeSections(
  current: DefinitionSections,
  patch: Partial<DefinitionSections>,
): DefinitionSections {
  return normalizeSections({
    ...current,
    ...patch,
    casosBorde: {
      ...current.casosBorde,
      ...(patch.casosBorde ?? {}),
    },
  });
}

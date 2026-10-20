import {
  normalizeSections,
  type DefinitionSections,
  type EdgeCaseKey,
} from "@/lib/definition/schema";
import { completeJson } from "./claude";
import { asRecord, asString, asStringArray } from "./parse";
import { definitionFromIdeaPrompt } from "./prompts";

const EDGE_KEYS: EdgeCaseKey[] = [
  "faltaInformacion",
  "accionFallida",
  "permisosInsuficientes",
  "recursoInexistente",
  "datosInvalidos",
  "dependenciaExterna",
];

export async function generateDefinitionFromIdea(
  idea: string,
  modifications?: string,
): Promise<DefinitionSections> {
  const trimmed = idea.trim();
  if (trimmed.length < 20) {
    throw new Error("La idea debe tener al menos 20 caracteres");
  }

  const prompt = definitionFromIdeaPrompt(trimmed, modifications);
  const raw = await completeJson<unknown>({
    ...prompt,
    maxTokens: 3000,
    timeoutMs: 35_000,
    label: "definition",
  });
  const obj = asRecord(raw);

  const esMulti =
    asString(obj.esMultiUsuario).toLowerCase().startsWith("n") ? "no" : "si";

  const casosRaw = asRecord(obj.casosBorde ?? {});
  const casosBorde: Partial<Record<EdgeCaseKey, string>> = {};
  for (const key of EDGE_KEYS) {
    const value = asString(casosRaw[key]);
    if (value) casosBorde[key] = value;
  }

  return normalizeSections({
    problema: asString(obj.problema),
    contexto: asString(obj.contexto),
    situacionActual: asString(obj.situacionActual),
    necesidad: asString(obj.necesidad),
    featuresPropuestas: asString(obj.featuresPropuestas),
    resultadosEsperados: asString(obj.resultadosEsperados),
    tiposUsuario: asStringArray(obj.tiposUsuario),
    mvpIncluye: asStringArray(obj.mvpIncluye),
    mvpExcluye: asStringArray(obj.mvpExcluye),
    recorridoPrincipal: asString(obj.recorridoPrincipal),
    esMultiUsuario: esMulti,
    requisitosFuncionales: asStringArray(obj.requisitosFuncionales),
    reglasNegocio: asStringArray(obj.reglasNegocio),
    restricciones: asStringArray(obj.restricciones),
    integraciones: asStringArray(obj.integraciones),
    seguridad: asStringArray(obj.seguridad),
    casosBorde,
  });
}

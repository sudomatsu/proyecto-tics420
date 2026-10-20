import type { ApiSpecDocument } from "@/lib/apispec/schema";
import type { DataModelDocument } from "@/lib/datamodel/schema";
import type { DefinitionSections } from "@/lib/definition/schema";
import type { FrontendSpecDocument } from "@/lib/frontend/schema";

const MAX_STR = 180;
const MAX_LIST = 6;

function clip(value: string, max = MAX_STR) {
  const t = value.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function clipList(values: string[], max = MAX_LIST) {
  return values.slice(0, max).map((v) => clip(v, 80));
}

/** Definición mínima para etapas técnicas (menos input tokens). */
export function compactDefinition(sections: DefinitionSections) {
  return {
    problema: clip(sections.problema),
    necesidad: clip(sections.necesidad),
    resultadosEsperados: clip(sections.resultadosEsperados, 120),
    tiposUsuario: clipList(sections.tiposUsuario, 5),
    mvpIncluye: clipList(sections.mvpIncluye),
    mvpExcluye: clipList(sections.mvpExcluye, 5),
    recorridoPrincipal: clip(sections.recorridoPrincipal, 140),
    esMultiUsuario: sections.esMultiUsuario,
    requisitosFuncionales: clipList(sections.requisitosFuncionales),
    reglasNegocio: clipList(sections.reglasNegocio, 4),
    restricciones: clipList(sections.restricciones, 4),
    integraciones: clipList(sections.integraciones, 4),
    seguridad: clipList(sections.seguridad, 4),
  };
}

export function compactDataModel(doc: DataModelDocument) {
  return {
    entities: doc.entities.slice(0, 10).map((e) => ({
      id: e.id,
      name: e.name,
      attributes: e.attributes.slice(0, 12).map((a) => ({
        name: a.name,
        type: a.type,
        isPk: a.isPk || undefined,
        isFk: a.isFk || undefined,
        required: a.required || undefined,
        unique: a.unique || undefined,
        referencesEntity: a.referencesEntity,
      })),
    })),
    relations: doc.relations.slice(0, 16).map((r) => ({
      from: r.fromEntityId,
      to: r.toEntityId,
      cardinality: r.cardinality,
      label: clip(r.label, 40),
    })),
  };
}

export function compactApiSpec(doc: ApiSpecDocument) {
  return {
    endpoints: doc.endpoints.slice(0, 24).map((ep) => ({
      id: ep.id,
      method: ep.method,
      path: ep.path,
      operation: ep.operation,
      requiresAuth: ep.requiresAuth,
      requiresProjectAccess: ep.requiresProjectAccess || undefined,
      relatedEntityIds: ep.relatedEntityIds.slice(0, 3),
    })),
  };
}

export function compactFrontend(doc: FrontendSpecDocument) {
  return {
    screens: doc.screens.slice(0, 12).map((s) => ({
      id: s.id,
      name: s.name,
      route: s.route,
      kind: s.kind,
      rolesAllowed: s.rolesAllowed,
      relatedEntityIds: s.relatedEntityIds.slice(0, 3),
    })),
    navigations: doc.navigations.slice(0, 16).map((n) => ({
      from: n.fromScreenId,
      to: n.toScreenId,
      label: clip(n.label, 40),
    })),
  };
}

export function toCompactJson(value: unknown) {
  return JSON.stringify(value);
}

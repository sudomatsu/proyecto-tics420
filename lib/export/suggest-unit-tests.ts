import type { ApiEndpoint, ApiSpecDocument } from "@/lib/apispec/schema";
import type { DefinitionSections } from "@/lib/definition/schema";
import { takeEndpoints } from "./markdown-compact";
import type { UnitTestCase } from "./unit-tests-schema";

function idFor(seed: string) {
  const slug = seed
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 40);
  return `ut_${slug || "case"}`;
}

function endpointHappy(ep: ApiEndpoint): UnitTestCase {
  return {
    id: idFor(`${ep.method}_${ep.path}_ok`),
    title: `${ep.method} ${ep.path} responde éxito con payload válido`,
    description: `Verifica el camino feliz de \`${ep.operation}\`: request válido → status esperado (${ep.responses.find((r) => r.status >= 200 && r.status < 300)?.status ?? 200}) y shape de respuesta coherente con el contrato.`,
    focus: "api",
    source: "suggested",
  };
}

function endpointAuth(ep: ApiEndpoint): UnitTestCase | null {
  if (!ep.requiresAuth && !ep.requiresProjectAccess) return null;
  return {
    id: idFor(`${ep.method}_${ep.path}_auth`),
    title: `${ep.method} ${ep.path} rechaza sin sesión o sin permiso`,
    description: ep.requiresProjectAccess
      ? `Sin sesión → 401; miembro sin rol adecuado o proyecto ajeno → 403. Cubre anti-IDOR para \`${ep.operation}\`.`
      : `Sin autenticación válida → 401 para \`${ep.operation}\`.`,
    focus: "auth",
    source: "suggested",
  };
}

export function suggestUnitTests(input: {
  sections: DefinitionSections | null;
  apiSpec: ApiSpecDocument | null;
}): UnitTestCase[] {
  const domainAndAuth: UnitTestCase[] = [];
  const apiCases: UnitTestCase[] = [];

  const sections = input.sections;
  if (sections) {
    for (const req of sections.requisitosFuncionales.slice(0, 6)) {
      const title = `Dominio: ${req}`.slice(0, 120);
      domainAndAuth.push({
        id: idFor(`domain_${req}`),
        title,
        description: `Prueba unitaria/de servicio que valide el requisito «${req}» con datos controlados y resultado observable.`,
        focus: "domain",
        source: "suggested",
      });
    }
    for (const rule of sections.seguridad.slice(0, 4)) {
      domainAndAuth.push({
        id: idFor(`sec_${rule}`),
        title: `Seguridad: ${rule}`.slice(0, 120),
        description: `Asegura que «${rule}» se cumple (p. ej. auth obligatoria, roles, o rechazo de input peligroso).`,
        focus: "auth",
        source: "suggested",
      });
    }
    if (sections.casosBorde.datosInvalidos) {
      domainAndAuth.push({
        id: idFor("edge_invalid"),
        title: "Validación rechaza datos inválidos",
        description: `Caso de borde: ${sections.casosBorde.datosInvalidos}`,
        focus: "domain",
        source: "suggested",
      });
    }
    if (sections.casosBorde.permisosInsuficientes) {
      domainAndAuth.push({
        id: idFor("edge_perms"),
        title: "Permisos insuficientes no filtran datos ajenos",
        description: `Caso de borde: ${sections.casosBorde.permisosInsuficientes}`,
        focus: "auth",
        source: "suggested",
      });
    }
  }

  // Cap API-derived cases so domain/security suggestions always fit.
  const endpoints = takeEndpoints(input.apiSpec?.endpoints ?? []).slice(0, 12);
  for (const ep of endpoints) {
    apiCases.push(endpointHappy(ep));
    const auth = endpointAuth(ep);
    if (auth) apiCases.push(auth);
  }

  return [...domainAndAuth, ...apiCases].slice(0, 40);
}

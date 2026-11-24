import { modificationsPromptBlock } from "./modifications";

export const SYSTEM_PRODUCT_ANALYST = `Analista de producto. Specs concretas en español neutro. Sin relleno. Listas cortas. Si hay modificaciones del usuario, aplícalas con prioridad.`;

export const SYSTEM_TECH_ARCHITECT = `Arquitecto de software MVP. Español neutro. JSON estricto al schema. Si hay modificaciones del usuario, aplícalas con prioridad.`;

export function definitionFromIdeaPrompt(
  idea: string,
  modifications?: string,
): {
  system: string;
  user: string;
} {
  const clipped = idea.trim().slice(0, 1500);
  return {
    system: SYSTEM_PRODUCT_ANALYST,
    user: `Completa definición de producto desde esta idea:

"""
${clipped}
"""

JSON con claves: problema,contexto,situacionActual,necesidad,featuresPropuestas,resultadosEsperados (strings); tiposUsuario,mvpIncluye,mvpExcluye,requisitosFuncionales,reglasNegocio,restricciones,integraciones,seguridad (string[], 2–6 ítems); recorridoPrincipal (string); esMultiUsuario ("si"|"no"); casosBorde {faltaInformacion,accionFallida,permisosInsuficientes,recursoInexistente,datosInvalidos,dependenciaExterna}.
Reglas: textos ≥1 frase concreta (no placeholders); listas 2–6 ítems accionables; mvpExcluye obligatorio; recorrido con pasos explícitos; casosBorde concretos (1 línea c/u). No dejes decisiones críticas implícitas.${modificationsPromptBlock(modifications)}`,
  };
}

export function dataModelPrompt(
  definitionJson: string,
  modifications?: string,
): {
  system: string;
  user: string;
} {
  return {
    system: SYSTEM_TECH_ARCHITECT,
    user: `Modelo de datos Postgres desde:

${definitionJson}

JSON: {explanation, entities:[{id,name(PascalCase),justification,attributes:[{name,type:uuid|text|varchar|int|bigint|boolean|timestamptz|date|numeric|jsonb,isPk,isFk,required,unique,indexed,referencesEntity?,referencesAttr?}]}], relations:[{id,fromEntityId,toEntityId,cardinality:1:1|1:N|N:M,label}]}
Máx 8 entidades. Cada una: PK uuid "id" + timestamptz. User si multi-usuario. Justificaciones ≤1 línea.${modificationsPromptBlock(modifications)}`,
  };
}

export function apiSpecPrompt(
  definitionJson: string,
  dataModelJson: string,
  modifications?: string,
): { system: string; user: string } {
  return {
    system: SYSTEM_TECH_ARCHITECT,
    user: `API REST desde definición + modelo.

Def: ${definitionJson}
Modelo: ${dataModelJson}

JSON: {explanation, endpoints:[{id,method,path(/api/...),operation,summary,requiresAuth,requiresProjectAccess,relatedEntityIds,mvpSource,params:[{name,in:path|query|header|body,type,required,validation?}],requestBody?,responses:[{status,description,bodySchema?}]}]}
Máx 16 endpoints. Summaries 1 línea. bodySchema/requestBody: ejemplo JSON en UNA línea corta (no multilínea). Incluye auth + CRUD principales + 401/403/404 donde aplique.${modificationsPromptBlock(modifications)}`,
  };
}

export function frontendPrompt(
  definitionJson: string,
  dataModelJson: string,
  apiJson: string,
  modifications?: string,
): { system: string; user: string } {
  return {
    system: SYSTEM_TECH_ARCHITECT,
    user: `Frontend (pantallas, mockups wireframe, matriz acción→API).

Def: ${definitionJson}
Modelo: ${dataModelJson}
API: ${apiJson}

JSON: {explanation, screens:[{id,name,route,kind:auth|home|list|detail|form|settings,purpose,mvpSource,rolesAllowed:[guest|viewer|editor|owner],relatedEntityIds}], navigations:[{id,fromScreenId,toScreenId,label,trigger}], mockups:[{screenId,title,layout:[{id,type:header|nav|content|form|list|actions|status,label,contents:string[]}],states:[{id:default|empty|loading|error|success,name,description}]}], actionMatrix:[{id,screenId,actionLabel,endpointId,endpointMethod,endpointPath,rolesAllowed,mvpSource}]}
Máx 10 pantallas. Mockups: solo layout + state default (sin htmlPreview). Textos cortos.${modificationsPromptBlock(modifications)}`,
  };
}

export function htmlMockupPrompt(input: {
  productName: string;
  screen: string;
  mockup: string;
  modifications?: string;
}): { system: string; user: string } {
  return {
    system: `Diseñador UI. UNA pantalla de app (mockup visual), no tour del producto. Español neutro. Solo HTML+CSS inline, sin JS. Si hay modificaciones del usuario, aplícalas con prioridad.`,
    user: `HTML completo (<!DOCTYPE html>) de ESTA pantalla sola.

Producto: ${input.productName}
Pantalla: ${input.screen}
Layout: ${input.mockup}

Sí: UI según kind; header/contenido/nav; datos de ejemplo; CSS en <style>; mobile-first; colores teal/slate.
No: recorrido 1–2–3 del MVP; panel de states; mezclar otras pantallas; narrar el negocio.
Solo HTML (opcional fence \`\`\`html). Compacto (<120 líneas).${modificationsPromptBlock(input.modifications)}`,
  };
}

export function architecturePrompt(
  definitionJson: string,
  dataModelJson: string,
  apiJson: string,
  frontendJson: string,
  modifications?: string,
): { system: string; user: string } {
  return {
    system: SYSTEM_TECH_ARCHITECT,
    user: `Arquitectura. selectedId ∈ monolith-next-pg|spa-api-pg|serverless-baas|microservices|bff-docker-redis

Def: ${definitionJson}
Modelo: ${dataModelJson}
API: ${apiJson}
FE: ${frontendJson}

JSON: {explanation, catalog (5 opciones id/name/origin/persistence/backend/frontend/infrastructure/operation/pros/cons/fitScore/fitReason — textos cortos), selectedId, stack, observability, security}. Prefiere monolith-next-pg para MVP web+Postgres.${modificationsPromptBlock(modifications)}`,
  };
}

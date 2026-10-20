export const SYSTEM_PRODUCT_ANALYST = `Eres un analista de producto senior. Generas especificaciones claras, concretas y accionables en español neutro. Evitas relleno y marketing. Prefieres listas cortas y decisiones explícitas.`;

export const SYSTEM_TECH_ARCHITECT = `Eres un arquitecto de software. Generas modelos técnicos coherentes, realistas para un MVP universitario/startup. Español neutro. JSON estricto según el schema pedido.`;

export function definitionFromIdeaPrompt(idea: string): {
  system: string;
  user: string;
} {
  return {
    system: SYSTEM_PRODUCT_ANALYST,
    user: `A partir de esta idea informal, completa una definición de producto.

Idea:
"""
${idea.trim()}
"""

Devuelve un JSON con exactamente estas claves:
{
  "problema": string,
  "contexto": string,
  "situacionActual": string,
  "necesidad": string,
  "featuresPropuestas": string,
  "resultadosEsperados": string,
  "tiposUsuario": string[],
  "mvpIncluye": string[],
  "mvpExcluye": string[],
  "recorridoPrincipal": string,
  "esMultiUsuario": "si" | "no",
  "requisitosFuncionales": string[],
  "reglasNegocio": string[],
  "restricciones": string[],
  "integraciones": string[],
  "seguridad": string[],
  "casosBorde": {
    "faltaInformacion": string,
    "accionFallida": string,
    "permisosInsuficientes": string,
    "recursoInexistente": string,
    "datosInvalidos": string,
    "dependenciaExterna": string
  }
}

Reglas: todos los campos de texto no vacíos; listas con al menos 2 ítems donde aplique; casosBorde con respuestas concretas.`,
  };
}

export function dataModelPrompt(definitionJson: string): {
  system: string;
  user: string;
} {
  return {
    system: SYSTEM_TECH_ARCHITECT,
    user: `Genera un modelo de datos físico (Postgres) a partir de esta definición:

${definitionJson}

JSON:
{
  "explanation": string,
  "entities": [{
    "id": string,
    "name": string (PascalCase),
    "justification": string,
    "attributes": [{
      "name": string,
      "type": "uuid"|"text"|"varchar"|"int"|"bigint"|"boolean"|"timestamptz"|"date"|"numeric"|"jsonb",
      "isPk": boolean,
      "isFk": boolean,
      "required": boolean,
      "unique": boolean,
      "indexed": boolean,
      "referencesEntity"?: string,
      "referencesAttr"?: string
    }]
  }],
  "relations": [{
    "id": string,
    "fromEntityId": string,
    "toEntityId": string,
    "cardinality": "1:1"|"1:N"|"N:M",
    "label": string
  }]
}

Cada entidad debe tener PK uuid "id" y al menos un timestamptz. Incluye User si hay multi-usuario.`,
  };
}

export function apiSpecPrompt(
  definitionJson: string,
  dataModelJson: string,
): { system: string; user: string } {
  return {
    system: SYSTEM_TECH_ARCHITECT,
    user: `Genera una especificación de API REST coherente con definición y modelo.

Definición:
${definitionJson}

Modelo:
${dataModelJson}

JSON:
{
  "explanation": string,
  "endpoints": [{
    "id": string,
    "method": "GET"|"POST"|"PUT"|"PATCH"|"DELETE",
    "path": string (empieza con /api/),
    "operation": string,
    "summary": string,
    "requiresAuth": boolean,
    "requiresProjectAccess": boolean,
    "relatedEntityIds": string[],
    "mvpSource": string,
    "params": [{"name":string,"in":"path"|"query"|"header"|"body","type":string,"required":boolean,"validation"?:string}],
    "requestBody"?: string,
    "responses": [{"status":number,"description":string,"bodySchema"?:string}]
  }]
}

Incluye auth, CRUD de entidades principales y al menos 401/403/404 donde aplique.
Reglas: máximo 20 endpoints; summaries de 1 línea.
En cada response incluye bodySchema con un ejemplo JSON concreto (valores de muestra, no solo tipos), multilínea si hace falta.
En requestBody también usa ejemplo JSON concreto cuando haya body.`,
  };
}

export function frontendPrompt(
  definitionJson: string,
  dataModelJson: string,
  apiJson: string,
): { system: string; user: string } {
  return {
    system: SYSTEM_TECH_ARCHITECT,
    user: `Genera especificación frontend (mapa de pantallas, mockups y matriz acción→API→rol).

Definición:
${definitionJson}

Modelo:
${dataModelJson}

API:
${apiJson}

JSON:
{
  "explanation": string,
  "screens": [{
    "id": string,
    "name": string,
    "route": string,
    "kind": "auth"|"home"|"list"|"detail"|"form"|"settings",
    "purpose": string,
    "mvpSource": string,
    "rolesAllowed": ("guest"|"viewer"|"editor"|"owner")[],
    "relatedEntityIds": string[]
  }],
  "navigations": [{
    "id": string,
    "fromScreenId": string,
    "toScreenId": string,
    "label": string,
    "trigger": string
  }],
  "mockups": [{
    "screenId": string,
    "title": string,
    "layout": [{"id":string,"type":"header"|"nav"|"content"|"form"|"list"|"actions"|"status","label":string,"contents":string[]}],
    "states": [{"id":"default"|"empty"|"loading"|"error"|"success","name":string,"description":string}]
  }],
  "actionMatrix": [{
    "id": string,
    "screenId": string,
    "actionLabel": string,
    "endpointId": string|null,
    "endpointMethod": string|null,
    "endpointPath": string|null,
    "rolesAllowed": ("guest"|"viewer"|"editor"|"owner")[],
    "mvpSource": string
  }]
}`,
  };
}

export function htmlMockupPrompt(input: {
  productName: string;
  screen: string;
  mockup: string;
}): { system: string; user: string } {
  return {
    system: `Eres un diseñador UI de producto. Entregas UNA sola pantalla de aplicación lista para usar (mockup visual), no documentación ni un recorrido del producto. Español neutro. Solo HTML+CSS, sin JavaScript.`,
    user: `Genera un documento HTML completo (<!DOCTYPE html>…) que muestre ÚNICAMENTE esta pantalla, como la vería un usuario al abrirla.

Producto: ${input.productName}

Pantalla (JSON — respeta name, route, kind y purpose):
${input.screen}

Estructura de layout (JSON — usa estos bloques como zonas de la UI):
${input.mockup}

Qué SÍ hacer:
- Diseña solo la UI de ESTA pantalla según su kind. Si es "home", es un dashboard/inicio concreto; si es "list", un listado; si es "form", un formulario; etc.
- Aspecto de app real (POS, SaaS, etc.): header, contenido, nav si aplica, datos de ejemplo creíbles.
- Un solo archivo con CSS en <style>. Sin <script>, sin CDNs, sin fuentes externas.
- Mobile-first dentro de un marco de teléfono o ventana de navegador.
- Tipografía clara, colores sobrios (teal/slate).

Qué NO hacer (importante):
- NO muestres el recorrido completo del producto como pasos 1–2–3–4–5, “valor principal”, storyboard ni onboarding del MVP.
- NO conviertas el array "states" del mockup en un panel visible (“Default / Carga / Error”). Esos states son notas internas; renderiza solo el estado normal (default) de la pantalla.
- NO mezcles en esta vista pantallas distintas (catálogo + carrito + checkout + login) salvo que el layout de ESTA pantalla lo pida explícitamente.
- NO expliques el flujo del negocio en la UI; la UI debe usarse, no narrarse.

Responde ÚNICAMENTE con el HTML (opcional fence \`\`\`html).`,
  };
}

export function architecturePrompt(
  definitionJson: string,
  dataModelJson: string,
  apiJson: string,
  frontendJson: string,
): { system: string; user: string } {
  return {
    system: SYSTEM_TECH_ARCHITECT,
    user: `Genera especificación de arquitectura. selectedId debe ser una de:
"monolith-next-pg"|"spa-api-pg"|"serverless-baas"|"microservices"|"bff-docker-redis"

Definición:
${definitionJson}

Modelo:
${dataModelJson}

API:
${apiJson}

Frontend:
${frontendJson}

JSON con claves: explanation, catalog (5 opciones con id/name/origin/persistence/backend/frontend/infrastructure/operation/pros/cons/fitScore/fitReason), selectedId, stack (persistence/backend/frontend/communication/docker/environments/envVars/components), observability (logging/metrics/tracing/monitoring/healthChecks), security (identity/sessionOrToken/sso/projectAuthorization/threats).

Prefiere monolith-next-pg si el producto es un MVP web colaborativo con Postgres.`,
  };
}

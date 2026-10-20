import type { DefinitionSections } from "@/lib/definition/schema";
import type { DataEntity, DataModelDocument } from "@/lib/datamodel/schema";
import {
  camelOperation,
  pluralizeResource,
  type ApiEndpoint,
  type ApiResponse,
  type ApiSpecDocument,
} from "./schema";

function errorBody(code: string, message: string) {
  return `{\n  "error": "${message}",\n  "code": "${code}"\n}`;
}

function authResponses(requiresProjectAccess: boolean): ApiResponse[] {
  const list: ApiResponse[] = [
    {
      status: 401,
      description: "Sin identidad válida (no autenticado)",
      bodySchema: errorBody("UNAUTHORIZED", "No autenticado"),
    },
  ];
  if (requiresProjectAccess) {
    list.push({
      status: 403,
      description: "Autenticado sin permiso sobre el recurso/proyecto",
      bodySchema: errorBody("FORBIDDEN", "Sin permiso sobre el recurso"),
    });
  }
  list.push({
    status: 500,
    description: "Error interno del servidor",
    bodySchema: errorBody("INTERNAL", "Error interno del servidor"),
  });
  return list;
}

function sampleForType(type: string, name: string): string {
  const lower = name.toLowerCase();
  if (type === "uuid") return `"550e8400-e29b-41d4-a716-446655440000"`;
  if (type === "boolean") return "true";
  if (type === "int" || type === "bigint") {
    return lower === "version" || lower.endsWith("_version") ? "1" : "42";
  }
  if (type === "numeric") return "19.99";
  if (type === "timestamptz" || type === "date") {
    return `"2026-03-15T14:30:00.000Z"`;
  }
  if (type === "jsonb") return `{ "key": "value" }`;
  if (lower.includes("email")) return `"user@example.com"`;
  if (lower.includes("name") || lower.includes("title")) {
    return `"Ejemplo ${name}"`;
  }
  if (lower.includes("url") || lower.includes("href")) {
    return `"https://example.com"`;
  }
  if (type === "text" || type === "varchar") return `"ejemplo_${name}"`;
  return `"ejemplo_${name}"`;
}

/** Concrete JSON example for docs / UI */
function entityExample(entity: DataEntity, options?: { omitPk?: boolean }) {
  const attrs = entity.attributes.filter((a) => {
    if (options?.omitPk && a.isPk) return false;
    if (a.name === "created_at" || a.name === "updated_at") return false;
    return true;
  });
  const lines = attrs.map(
    (a) => `  "${a.name}": ${sampleForType(a.type, a.name)}`,
  );
  return `{\n${lines.join(",\n")}\n}`;
}

function listExample(entity: DataEntity) {
  const item = entityExample(entity)
    .split("\n")
    .map((line, i) => (i === 0 ? line : `    ${line}`))
    .join("\n");
  return `{\n  "items": [\n    ${item}\n  ],\n  "total": 1\n}`;
}

function bodyFields(entity: DataEntity) {
  return entity.attributes
    .filter((a) => !a.isPk && a.name !== "created_at" && a.name !== "updated_at")
    .map((a) => ({
      name: a.name,
      in: "body" as const,
      type: a.type,
      required: a.required,
      validation: a.unique ? "unique" : a.required ? "required" : undefined,
    }));
}

function shouldOmitDelete(sections: DefinitionSections) {
  return sections.mvpExcluye.some((item) =>
    /elimin|borr|delete|destroy/i.test(item),
  );
}

function crudForEntity(
  entity: DataEntity,
  sections: DefinitionSections,
): ApiEndpoint[] {
  const resource = pluralizeResource(entity.name);
  const base = `/api/${resource}`;
  const projectAccess = entity.name !== "User";
  const mvpSource =
    sections.mvpIncluye.find((item) =>
      item.toLowerCase().includes(entity.name.toLowerCase()),
    ) ??
    sections.requisitosFuncionales.find((item) =>
      item.toLowerCase().includes(entity.name.toLowerCase()),
    ) ??
    (sections.recorridoPrincipal.slice(0, 120) ||
      `Entidad ${entity.name} del modelo aprobado`);

  const list: ApiEndpoint = {
    id: `ep_${entity.id}_list`,
    method: "GET",
    path: base,
    operation: camelOperation("list", entity.name),
    summary: `Listar ${entity.name}`,
    requiresAuth: true,
    requiresProjectAccess: projectAccess,
    relatedEntityIds: [entity.id],
    mvpSource,
    params: [
      {
        name: "Authorization",
        in: "header",
        type: "string",
        required: true,
        validation: "Bearer token",
      },
      {
        name: "page",
        in: "query",
        type: "int",
        required: false,
        validation: ">=1",
      },
      {
        name: "limit",
        in: "query",
        type: "int",
        required: false,
        validation: "1..100",
      },
    ],
    responses: [
      {
        status: 200,
        description: "Listado paginado",
        bodySchema: listExample(entity),
      },
      {
        status: 400,
        description: "Query inválida",
        bodySchema: errorBody("VALIDATION", "Query inválida"),
      },
      ...authResponses(projectAccess),
    ],
  };

  const getOne: ApiEndpoint = {
    id: `ep_${entity.id}_get`,
    method: "GET",
    path: `${base}/{id}`,
    operation: camelOperation("get", entity.name),
    summary: `Obtener ${entity.name} por id`,
    requiresAuth: true,
    requiresProjectAccess: projectAccess,
    relatedEntityIds: [entity.id],
    mvpSource,
    params: [
      {
        name: "Authorization",
        in: "header",
        type: "string",
        required: true,
        validation: "Bearer token",
      },
      {
        name: "id",
        in: "path",
        type: "uuid",
        required: true,
        validation: "uuid",
      },
    ],
    responses: [
      {
        status: 200,
        description: "Recurso encontrado",
        bodySchema: entityExample(entity),
      },
      {
        status: 404,
        description: "Recurso no existe",
        bodySchema: errorBody("NOT_FOUND", "Recurso no encontrado"),
      },
      ...authResponses(projectAccess),
    ],
  };

  const create: ApiEndpoint = {
    id: `ep_${entity.id}_create`,
    method: "POST",
    path: base,
    operation: camelOperation("create", entity.name),
    summary: `Crear ${entity.name}`,
    requiresAuth: true,
    requiresProjectAccess: projectAccess,
    relatedEntityIds: [entity.id],
    mvpSource,
    params: [
      {
        name: "Authorization",
        in: "header",
        type: "string",
        required: true,
        validation: "Bearer token",
      },
      ...bodyFields(entity),
    ],
    requestBody: entityExample(entity, { omitPk: true }),
    responses: [
      {
        status: 201,
        description: "Creado",
        bodySchema: entityExample(entity),
      },
      {
        status: 400,
        description: "Body inválido",
        bodySchema: errorBody("VALIDATION", "Body inválido"),
      },
      {
        status: 422,
        description: "Validación de negocio fallida",
        bodySchema: errorBody("UNPROCESSABLE", "Validación de negocio fallida"),
      },
      ...authResponses(projectAccess),
    ],
  };

  const patch: ApiEndpoint = {
    id: `ep_${entity.id}_patch`,
    method: "PATCH",
    path: `${base}/{id}`,
    operation: camelOperation("update", entity.name),
    summary: `Actualizar parcialmente ${entity.name}`,
    requiresAuth: true,
    requiresProjectAccess: projectAccess,
    relatedEntityIds: [entity.id],
    mvpSource,
    params: [
      {
        name: "Authorization",
        in: "header",
        type: "string",
        required: true,
        validation: "Bearer token",
      },
      {
        name: "id",
        in: "path",
        type: "uuid",
        required: true,
        validation: "uuid",
      },
      {
        name: "version",
        in: "body",
        type: "int",
        required: true,
        validation: "optimistic concurrency",
      },
      ...bodyFields(entity).map((p) => ({ ...p, required: false })),
    ],
    requestBody: `{\n  "version": 1,\n${entityExample(entity, { omitPk: true })
      .split("\n")
      .slice(1, -1)
      .join("\n")}\n}`,
    responses: [
      {
        status: 200,
        description: "Actualizado",
        bodySchema: entityExample(entity),
      },
      {
        status: 404,
        description: "Recurso no existe",
        bodySchema: errorBody("NOT_FOUND", "Recurso no encontrado"),
      },
      {
        status: 409,
        description: "Conflicto de versión",
        bodySchema: errorBody("CONFLICT", "La versión no coincide"),
      },
      {
        status: 422,
        description: "Validación de negocio fallida",
        bodySchema: errorBody("UNPROCESSABLE", "Validación de negocio fallida"),
      },
      ...authResponses(projectAccess),
    ],
  };

  const endpoints = [list, getOne, create, patch];

  if (!shouldOmitDelete(sections)) {
    endpoints.push({
      id: `ep_${entity.id}_delete`,
      method: "DELETE",
      path: `${base}/{id}`,
      operation: camelOperation("delete", entity.name),
      summary: `Eliminar ${entity.name}`,
      requiresAuth: true,
      requiresProjectAccess: projectAccess,
      relatedEntityIds: [entity.id],
      mvpSource,
      params: [
        {
          name: "Authorization",
          in: "header",
          type: "string",
          required: true,
          validation: "Bearer token",
        },
        {
          name: "id",
          in: "path",
          type: "uuid",
          required: true,
          validation: "uuid",
        },
      ],
      responses: [
        {
          status: 204,
          description: "Eliminado sin cuerpo",
        },
        {
          status: 404,
          description: "Recurso no existe",
          bodySchema: errorBody("NOT_FOUND", "Recurso no encontrado"),
        },
        ...authResponses(projectAccess),
      ],
    });
  }

  return endpoints;
}

export function generateApiSpec(
  dataModel: DataModelDocument,
  sections: DefinitionSections,
): ApiSpecDocument {
  const endpoints: ApiEndpoint[] = [];

  for (const entity of dataModel.entities) {
    // Skip pure join tables for full CRUD noise reduction? Plan says each entity gets CRUD.
    endpoints.push(...crudForEntity(entity, sections));
  }

  // Health-style public endpoint for observability mentioned in security/MVP often
  endpoints.unshift({
    id: "ep_health",
    method: "GET",
    path: "/api/health",
    operation: "healthCheck",
    summary: "Estado del servicio",
    requiresAuth: false,
    requiresProjectAccess: false,
    relatedEntityIds: [],
    mvpSource: "Operación / observabilidad del MVP",
    params: [],
    responses: [
      {
        status: 200,
        description: "Servicio disponible",
        bodySchema: '{\n  "ok": true,\n  "service": "ideator",\n  "ts": "2026-03-15T14:30:00.000Z"\n}',
      },
      {
        status: 500,
        description: "Error interno",
        bodySchema: errorBody("INTERNAL", "Error interno del servidor"),
      },
    ],
  });

  const explanation = [
    "Inventario de API generado automáticamente a partir del modelo de datos aprobado y la definición funcional READY.",
    `Recorrido principal: ${sections.recorridoPrincipal.slice(0, 160) || "n/d"}.`,
    `Se cubre CRUD por entidad del modelo (${dataModel.entities.length} entidades).`,
    "Los endpoints de dominio exigen autenticación y autorización de proyecto (401 vs 403).",
    "Los contratos de entrada/salida usan atributos del modelo físico aprobado.",
  ].join(" ");

  return { explanation, endpoints };
}

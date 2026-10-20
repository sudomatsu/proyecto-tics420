import type { ApiEndpoint, ApiSpecDocument } from "@/lib/apispec/schema";
import { pluralizeResource } from "@/lib/apispec/schema";
import type { DataEntity, DataModelDocument } from "@/lib/datamodel/schema";
import type { DefinitionSections } from "@/lib/definition/schema";
import { renderMockupHtml } from "./html-mockup";
import type {
  ActionMatrixRow,
  FrontendSpecDocument,
  ScreenMockup,
  UiNavigation,
  UiRole,
  UiScreen,
} from "./schema";

const ALL_AUTH: UiRole[] = ["viewer", "editor", "owner"];
const WRITE_ROLES: UiRole[] = ["editor", "owner"];

function slugify(name: string) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

function mvpFor(sections: DefinitionSections, needle: string) {
  const lower = needle.toLowerCase();
  return (
    sections.mvpIncluye.find((item) => item.toLowerCase().includes(lower)) ??
    sections.requisitosFuncionales.find((item) =>
      item.toLowerCase().includes(lower),
    ) ??
    (sections.recorridoPrincipal.slice(0, 120) || `Pantalla ${needle}`)
  );
}

function findEndpoint(
  endpoints: ApiEndpoint[],
  method: string,
  pathSuffix: string,
) {
  return endpoints.find(
    (ep) =>
      ep.method === method &&
      (ep.path === pathSuffix || ep.path.endsWith(pathSuffix)),
  );
}

function rolesForMethod(method: string): UiRole[] {
  if (method === "GET") return ALL_AUTH;
  return WRITE_ROLES;
}

function shouldOmitDelete(sections: DefinitionSections) {
  return sections.mvpExcluye.some((item) =>
    /elimin|borr|delete|destroy/i.test(item),
  );
}

function domainEntities(dataModel: DataModelDocument): DataEntity[] {
  return dataModel.entities.filter((entity) => entity.name !== "User");
}

function mockupForScreen(
  screen: UiScreen,
  entityName?: string,
): ScreenMockup {
  const label = entityName ?? screen.name;
  const layout =
    screen.kind === "auth"
      ? [
          {
            id: `${screen.id}_h`,
            type: "header" as const,
            label: "Marca / título",
            contents: ["Nombre del producto", "Acceso"],
          },
          {
            id: `${screen.id}_f`,
            type: "form" as const,
            label: "Credenciales",
            contents: ["Email", "Contraseña", "CTA Iniciar sesión"],
          },
          {
            id: `${screen.id}_s`,
            type: "status" as const,
            label: "Feedback",
            contents: ["Error de credenciales", "Redirección post-login"],
          },
        ]
      : screen.kind === "list"
        ? [
            {
              id: `${screen.id}_h`,
              type: "header" as const,
              label: `Listado de ${label}`,
              contents: ["Título", "Buscar", "Filtros"],
            },
            {
              id: `${screen.id}_n`,
              type: "nav" as const,
              label: "Navegación",
              contents: ["Inicio", label, "Ajustes"],
            },
            {
              id: `${screen.id}_l`,
              type: "list" as const,
              label: "Filas",
              contents: [
                "Columnas principales del recurso",
                "Acción ver detalle",
                "Acción crear (si rol lo permite)",
              ],
            },
            {
              id: `${screen.id}_a`,
              type: "actions" as const,
              label: "Acciones",
              contents: ["Crear", "Abrir detalle"],
            },
          ]
        : screen.kind === "detail"
          ? [
              {
                id: `${screen.id}_h`,
                type: "header" as const,
                label: `Detalle ${label}`,
                contents: ["Nombre / id", "Volver al listado"],
              },
              {
                id: `${screen.id}_c`,
                type: "content" as const,
                label: "Campos",
                contents: ["Atributos del recurso", "Metadatos"],
              },
              {
                id: `${screen.id}_a`,
                type: "actions" as const,
                label: "Acciones",
                contents: ["Editar", "Eliminar (si aplica)"],
              },
            ]
          : screen.kind === "form"
            ? [
                {
                  id: `${screen.id}_h`,
                  type: "header" as const,
                  label: `Formulario ${label}`,
                  contents: ["Título crear/editar", "Cancelar"],
                },
                {
                  id: `${screen.id}_f`,
                  type: "form" as const,
                  label: "Campos editables",
                  contents: [
                    "Inputs según atributos del modelo",
                    "Validación inline",
                  ],
                },
                {
                  id: `${screen.id}_a`,
                  type: "actions" as const,
                  label: "Persistencia",
                  contents: ["Guardar", "Cancelar"],
                },
                {
                  id: `${screen.id}_s`,
                  type: "status" as const,
                  label: "Estados",
                  contents: ["Éxito", "Error de validación", "Conflicto"],
                },
              ]
            : screen.kind === "settings"
              ? [
                  {
                    id: `${screen.id}_h`,
                    type: "header" as const,
                    label: "Ajustes / equipo",
                    contents: ["Miembros", "Invitaciones"],
                  },
                  {
                    id: `${screen.id}_c`,
                    type: "content" as const,
                    label: "Roles",
                    contents: [
                      "Lista de miembros con rol",
                      "Invite solo OWNER/EDITOR",
                    ],
                  },
                ]
              : [
                  {
                    id: `${screen.id}_h`,
                    type: "header" as const,
                    label: "Inicio",
                    contents: ["Saludo al usuario", "Rol actual"],
                  },
                  {
                    id: `${screen.id}_n`,
                    type: "nav" as const,
                    label: "Atajos",
                    contents: ["Nueva acción principal", "Ver listado", "Ajustes"],
                  },
                  {
                    id: `${screen.id}_c`,
                    type: "content" as const,
                    label: "Resumen",
                    contents: [
                      "Tarjetas o métricas de esta pantalla",
                      "Actividad reciente (2–3 ítems)",
                    ],
                  },
                  {
                    id: `${screen.id}_a`,
                    type: "actions" as const,
                    label: "CTA",
                    contents: ["Ir a la acción principal"],
                  },
                ];

  const states =
    screen.kind === "list" || screen.kind === "form" || screen.kind === "detail"
      ? [
          {
            id: "default" as const,
            name: "Default",
            description: "Datos cargados y acciones visibles según rol",
          },
          {
            id: "loading" as const,
            name: "Carga",
            description: "Skeleton o spinner mientras se consulta la API",
          },
          {
            id: "empty" as const,
            name: "Vacío",
            description: "Sin registros; CTA a crear si el rol lo permite",
          },
          {
            id: "error" as const,
            name: "Error",
            description: "401/403/500 o fallo de red con mensaje recuperable",
          },
          {
            id: "success" as const,
            name: "Éxito",
            description: "Confirmación tras mutación (toast o banner)",
          },
        ]
      : [
          {
            id: "default" as const,
            name: "Default",
            description: "Estado listo para la acción principal",
          },
          {
            id: "loading" as const,
            name: "Carga",
            description: "Transición mientras autentica o navega",
          },
          {
            id: "error" as const,
            name: "Error",
            description: "Credenciales inválidas o sin permiso",
          },
        ];

  const mockup: ScreenMockup = {
    screenId: screen.id,
    title: screen.name,
    layout,
    states,
  };
  mockup.htmlPreview = renderMockupHtml(mockup, screen);
  return mockup;
}

export function generateFrontendSpec(
  dataModel: DataModelDocument,
  apiSpec: ApiSpecDocument,
  sections: DefinitionSections,
): FrontendSpecDocument {
  const screens: UiScreen[] = [];
  const navigations: UiNavigation[] = [];
  const actionMatrix: ActionMatrixRow[] = [];
  const omitDelete = shouldOmitDelete(sections);
  const entities = domainEntities(dataModel);
  const recorrido =
    sections.recorridoPrincipal.slice(0, 160) || "Recorrido principal del MVP";

  const login: UiScreen = {
    id: "scr_login",
    name: "Iniciar sesión",
    route: "/sign-in",
    kind: "auth",
    purpose: "Autenticar al usuario antes de acceder al valor del producto",
    mvpSource: mvpFor(sections, "auth") || "Autenticación del MVP",
    rolesAllowed: ["guest"],
    relatedEntityIds: [],
  };
  screens.push(login);

  const home: UiScreen = {
    id: "scr_home",
    name: "Inicio",
    route: "/app",
    kind: "home",
    purpose: recorrido,
    mvpSource: recorrido,
    rolesAllowed: ALL_AUTH,
    relatedEntityIds: entities.map((e) => e.id),
  };
  screens.push(home);

  navigations.push({
    id: "nav_login_home",
    fromScreenId: login.id,
    toScreenId: home.id,
    label: "Tras autenticación",
    trigger: "Login exitoso",
  });

  actionMatrix.push({
    id: "act_login",
    screenId: login.id,
    actionLabel: "Iniciar sesión",
    endpointId: null,
    endpointMethod: null,
    endpointPath: null,
    rolesAllowed: ["guest"],
    mvpSource: login.mvpSource,
  });

  for (const entity of entities) {
    const resource = pluralizeResource(entity.name);
    const basePath = `/api/${resource}`;
    const listEp = findEndpoint(apiSpec.endpoints, "GET", basePath);
    const getEp = findEndpoint(apiSpec.endpoints, "GET", `${basePath}/{id}`);
    const createEp = findEndpoint(apiSpec.endpoints, "POST", basePath);
    const patchEp = findEndpoint(apiSpec.endpoints, "PATCH", `${basePath}/{id}`);
    const deleteEp = omitDelete
      ? undefined
      : findEndpoint(apiSpec.endpoints, "DELETE", `${basePath}/{id}`);

    const listScreen: UiScreen = {
      id: `scr_${entity.id}_list`,
      name: `Listar ${entity.name}`,
      route: `/app/${slugify(entity.name)}`,
      kind: "list",
      purpose: `Explorar y seleccionar ${entity.name}`,
      mvpSource: mvpFor(sections, entity.name),
      rolesAllowed: ALL_AUTH,
      relatedEntityIds: [entity.id],
    };
    const detailScreen: UiScreen = {
      id: `scr_${entity.id}_detail`,
      name: `Detalle ${entity.name}`,
      route: `/app/${slugify(entity.name)}/[id]`,
      kind: "detail",
      purpose: `Consultar un ${entity.name}`,
      mvpSource: mvpFor(sections, entity.name),
      rolesAllowed: ALL_AUTH,
      relatedEntityIds: [entity.id],
    };
    const formScreen: UiScreen = {
      id: `scr_${entity.id}_form`,
      name: `Formulario ${entity.name}`,
      route: `/app/${slugify(entity.name)}/new`,
      kind: "form",
      purpose: `Crear o editar ${entity.name}`,
      mvpSource: mvpFor(sections, entity.name),
      rolesAllowed: WRITE_ROLES,
      relatedEntityIds: [entity.id],
    };

    screens.push(listScreen, detailScreen, formScreen);

    navigations.push(
      {
        id: `nav_home_${entity.id}_list`,
        fromScreenId: home.id,
        toScreenId: listScreen.id,
        label: `Ir a ${entity.name}`,
        trigger: "CTA / nav",
      },
      {
        id: `nav_${entity.id}_list_detail`,
        fromScreenId: listScreen.id,
        toScreenId: detailScreen.id,
        label: "Abrir detalle",
        trigger: "Click en fila",
      },
      {
        id: `nav_${entity.id}_list_form`,
        fromScreenId: listScreen.id,
        toScreenId: formScreen.id,
        label: "Crear",
        trigger: "Botón crear",
      },
      {
        id: `nav_${entity.id}_detail_form`,
        fromScreenId: detailScreen.id,
        toScreenId: formScreen.id,
        label: "Editar",
        trigger: "Botón editar",
      },
      {
        id: `nav_${entity.id}_form_list`,
        fromScreenId: formScreen.id,
        toScreenId: listScreen.id,
        label: "Tras guardar",
        trigger: "Submit exitoso",
      },
    );

    if (listEp) {
      actionMatrix.push({
        id: `act_${entity.id}_list`,
        screenId: listScreen.id,
        actionLabel: `Cargar listado ${entity.name}`,
        endpointId: listEp.id,
        endpointMethod: listEp.method,
        endpointPath: listEp.path,
        rolesAllowed: rolesForMethod(listEp.method),
        mvpSource: listEp.mvpSource,
      });
    }
    if (getEp) {
      actionMatrix.push({
        id: `act_${entity.id}_get`,
        screenId: detailScreen.id,
        actionLabel: `Cargar detalle ${entity.name}`,
        endpointId: getEp.id,
        endpointMethod: getEp.method,
        endpointPath: getEp.path,
        rolesAllowed: rolesForMethod(getEp.method),
        mvpSource: getEp.mvpSource,
      });
    }
    if (createEp) {
      actionMatrix.push({
        id: `act_${entity.id}_create`,
        screenId: formScreen.id,
        actionLabel: `Crear ${entity.name}`,
        endpointId: createEp.id,
        endpointMethod: createEp.method,
        endpointPath: createEp.path,
        rolesAllowed: rolesForMethod(createEp.method),
        mvpSource: createEp.mvpSource,
      });
    }
    if (patchEp) {
      actionMatrix.push({
        id: `act_${entity.id}_patch`,
        screenId: formScreen.id,
        actionLabel: `Actualizar ${entity.name}`,
        endpointId: patchEp.id,
        endpointMethod: patchEp.method,
        endpointPath: patchEp.path,
        rolesAllowed: rolesForMethod(patchEp.method),
        mvpSource: patchEp.mvpSource,
      });
    }
    if (deleteEp) {
      actionMatrix.push({
        id: `act_${entity.id}_delete`,
        screenId: detailScreen.id,
        actionLabel: `Eliminar ${entity.name}`,
        endpointId: deleteEp.id,
        endpointMethod: deleteEp.method,
        endpointPath: deleteEp.path,
        rolesAllowed: rolesForMethod(deleteEp.method),
        mvpSource: deleteEp.mvpSource,
      });
    }
  }

  if (sections.esMultiUsuario === "si") {
    const settings: UiScreen = {
      id: "scr_settings",
      name: "Equipo y permisos",
      route: "/app/settings",
      kind: "settings",
      purpose: "Gestionar miembros y roles del espacio compartido",
      mvpSource: mvpFor(sections, "multi") || "Colaboración multi-usuario",
      rolesAllowed: WRITE_ROLES,
      relatedEntityIds: [],
    };
    screens.push(settings);
    navigations.push({
      id: "nav_home_settings",
      fromScreenId: home.id,
      toScreenId: settings.id,
      label: "Ajustes de equipo",
      trigger: "Nav",
    });
    actionMatrix.push({
      id: "act_settings_view",
      screenId: settings.id,
      actionLabel: "Ver miembros",
      endpointId: null,
      endpointMethod: null,
      endpointPath: null,
      rolesAllowed: WRITE_ROLES,
      mvpSource: settings.mvpSource,
    });
  }

  const mockups = screens.map((screen) => {
    const entity = entities.find((e) =>
      screen.relatedEntityIds.includes(e.id),
    );
    return mockupForScreen(screen, entity?.name);
  });

  const explanation = [
    "Mapa de pantallas, mockups y matriz pantalla→acción→endpoint→rol generados de forma determinista.",
    `Recorrido principal: ${recorrido}.`,
    `Tipos de usuario declarados: ${(sections.tiposUsuario.join(", ") || "n/d")}.`,
    `Pantallas: ${screens.length}; acciones alineadas a la API aprobada: ${actionMatrix.filter((a) => a.endpointId).length}.`,
    "Las mutaciones quedan restringidas a roles editor/owner; lectura a viewer/editor/owner.",
  ].join(" ");

  return {
    explanation,
    screens,
    navigations,
    mockups,
    actionMatrix,
  };
}

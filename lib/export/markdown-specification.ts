import type { ApiSpecDocument } from "@/lib/apispec/schema";
import type { DataModelDocument } from "@/lib/datamodel/schema";
import { toMermaidEr } from "@/lib/datamodel/mermaid";
import type { DefinitionSections } from "@/lib/definition/schema";
import { EDGE_CASE_LABELS } from "@/lib/definition/schema";
import type { FrontendSpecDocument } from "@/lib/frontend/schema";
import { toMermaidScreenMap } from "@/lib/frontend/mermaid";

export type SpecMarkdownInput = {
  projectName: string;
  sections: DefinitionSections;
  dataModel: DataModelDocument;
  apiSpec: ApiSpecDocument;
  frontend: FrontendSpecDocument;
};

function list(items: string[]) {
  if (!items.length) return "_Ninguno._";
  return items.map((item) => `- ${item}`).join("\n");
}

export function generateSpecificationMarkdown(input: SpecMarkdownInput): string {
  const { projectName, sections, dataModel, apiSpec, frontend } = input;
  const lines: string[] = [];

  lines.push(`# Especificación del producto: ${projectName}`);
  lines.push("");
  lines.push(
    "> Documento autocontenido generado por Ideator. Una IA externa debe poder implementar el producto sin recuperar el historial conversacional.",
  );
  lines.push("");

  lines.push("## 1. Problema y contexto");
  lines.push("");
  lines.push(`**Problema:** ${sections.problema}`);
  lines.push("");
  lines.push(`**Contexto:** ${sections.contexto}`);
  lines.push("");
  lines.push(`**Situación actual:** ${sections.situacionActual || "_n/d_"}`);
  lines.push("");
  lines.push(`**Necesidad:** ${sections.necesidad}`);
  lines.push("");
  lines.push(`**Resultados esperados:** ${sections.resultadosEsperados}`);
  lines.push("");

  lines.push("## 2. Usuarios y MVP");
  lines.push("");
  lines.push("### Tipos de usuario");
  lines.push(list(sections.tiposUsuario));
  lines.push("");
  lines.push(`**Multi-usuario:** ${sections.esMultiUsuario || "n/d"}`);
  lines.push("");
  lines.push("### MVP incluye");
  lines.push(list(sections.mvpIncluye));
  lines.push("");
  lines.push("### MVP excluye");
  lines.push(list(sections.mvpExcluye));
  lines.push("");
  lines.push("### Recorrido principal");
  lines.push("");
  lines.push(sections.recorridoPrincipal || "_n/d_");
  lines.push("");

  lines.push("## 3. Requisitos y reglas");
  lines.push("");
  lines.push("### Requisitos funcionales");
  lines.push(list(sections.requisitosFuncionales));
  lines.push("");
  lines.push("### Reglas de negocio");
  lines.push(list(sections.reglasNegocio));
  lines.push("");
  lines.push("### Restricciones");
  lines.push(list(sections.restricciones));
  lines.push("");
  lines.push("### Integraciones");
  lines.push(list(sections.integraciones));
  lines.push("");
  lines.push("### Seguridad");
  lines.push(list(sections.seguridad));
  lines.push("");

  lines.push("## 4. Casos de borde");
  lines.push("");
  for (const [key, label] of Object.entries(EDGE_CASE_LABELS)) {
    const value =
      sections.casosBorde[key as keyof typeof sections.casosBorde] ?? "_n/d_";
    lines.push(`- **${label}:** ${value}`);
  }
  lines.push("");

  lines.push("## 5. Modelo de datos");
  lines.push("");
  lines.push(dataModel.explanation);
  lines.push("");
  for (const entity of dataModel.entities) {
    lines.push(`### Entidad \`${entity.name}\``);
    lines.push("");
    lines.push(entity.justification);
    lines.push("");
    lines.push("| Atributo | Tipo | PK | FK | Required | Unique |");
    lines.push("|---|---|---|---|---|---|");
    for (const attr of entity.attributes) {
      lines.push(
        `| ${attr.name} | ${attr.type} | ${attr.isPk ? "sí" : ""} | ${attr.isFk ? "sí" : ""} | ${attr.required ? "sí" : ""} | ${attr.unique ? "sí" : ""} |`,
      );
    }
    lines.push("");
  }
  if (dataModel.relations.length) {
    lines.push("### Relaciones");
    lines.push("");
    for (const rel of dataModel.relations) {
      const from = dataModel.entities.find((e) => e.id === rel.fromEntityId)?.name;
      const to = dataModel.entities.find((e) => e.id === rel.toEntityId)?.name;
      lines.push(
        `- ${from ?? rel.fromEntityId} → ${to ?? rel.toEntityId} (${rel.cardinality}): ${rel.label}`,
      );
    }
    lines.push("");
  }
  lines.push("### Diagrama ER (Mermaid)");
  lines.push("");
  lines.push("```mermaid");
  lines.push(toMermaidEr(dataModel));
  lines.push("```");
  lines.push("");

  lines.push("## 6. Servicios / API");
  lines.push("");
  lines.push(apiSpec.explanation);
  lines.push("");
  for (const ep of apiSpec.endpoints) {
    lines.push(`### \`${ep.method} ${ep.path}\` — ${ep.operation}`);
    lines.push("");
    lines.push(ep.summary);
    lines.push("");
    lines.push(`- Auth: ${ep.requiresAuth ? "sí" : "no"}`);
    lines.push(
      `- Authz de proyecto: ${ep.requiresProjectAccess ? "sí (401/403)" : "no"}`,
    );
    lines.push(`- Origen MVP: ${ep.mvpSource}`);
    if (ep.requestBody) {
      lines.push(`- Request body: \`${ep.requestBody}\``);
    }
    if (ep.params.length) {
      lines.push("- Parámetros:");
      for (const p of ep.params) {
        lines.push(
          `  - \`${p.in}:${p.name}\` (${p.type}${p.required ? ", required" : ""})`,
        );
      }
    }
    lines.push("- Respuestas:");
    for (const r of ep.responses) {
      lines.push(
        `  - **${r.status}** — ${r.description}${r.bodySchema ? ` \`${r.bodySchema}\`` : ""}`,
      );
    }
    lines.push("");
  }

  lines.push("## 7. Interfaz (pantallas)");
  lines.push("");
  lines.push(frontend.explanation);
  lines.push("");
  lines.push("### Pantallas");
  lines.push("");
  for (const screen of frontend.screens) {
    lines.push(
      `- **${screen.name}** (\`${screen.route}\`, ${screen.kind}) — ${screen.purpose}. Roles: ${screen.rolesAllowed.join(", ")}.`,
    );
  }
  lines.push("");
  lines.push("### Matriz acción → endpoint → rol");
  lines.push("");
  lines.push("| Pantalla | Acción | Endpoint | Roles |");
  lines.push("|---|---|---|---|");
  for (const row of frontend.actionMatrix) {
    const screen =
      frontend.screens.find((s) => s.id === row.screenId)?.name ?? row.screenId;
    const endpoint =
      row.endpointMethod && row.endpointPath
        ? `${row.endpointMethod} ${row.endpointPath}`
        : "—";
    lines.push(
      `| ${screen} | ${row.actionLabel} | ${endpoint} | ${row.rolesAllowed.join(", ")} |`,
    );
  }
  lines.push("");
  lines.push("### Mapa de navegación (Mermaid)");
  lines.push("");
  lines.push("```mermaid");
  lines.push(toMermaidScreenMap(frontend));
  lines.push("```");
  lines.push("");

  lines.push("---");
  lines.push("");
  lines.push(
    "_Fin de la especificación. Ver también el documento de Arquitectura del mismo proyecto._",
  );
  lines.push("");

  return lines.join("\n");
}

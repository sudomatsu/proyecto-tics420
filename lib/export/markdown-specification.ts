import type { ApiSpecDocument } from "@/lib/apispec/schema";
import type { DataModelDocument } from "@/lib/datamodel/schema";
import { toMermaidEr } from "@/lib/datamodel/mermaid";
import type { DefinitionSections } from "@/lib/definition/schema";
import { EDGE_CASE_LABELS } from "@/lib/definition/schema";
import type { FrontendSpecDocument } from "@/lib/frontend/schema";
import { toMermaidScreenMap } from "@/lib/frontend/mermaid";
import {
  clipList,
  clipText,
  takeAttrs,
  takeEndpoints,
  takeEntities,
  takeMatrix,
  takeScreens,
} from "./markdown-compact";
import type { UnitTestCase } from "./unit-tests-schema";

export type SpecMarkdownInput = {
  projectName: string;
  sections: DefinitionSections;
  dataModel: DataModelDocument;
  apiSpec: ApiSpecDocument;
  frontend: FrontendSpecDocument;
  unitTests?: UnitTestCase[];
};

function list(items: string[]) {
  const clipped = clipList(items);
  if (!clipped.length) return "_Ninguno._";
  return clipped.map((item) => `- ${item}`).join("\n");
}

export function generateSpecificationMarkdown(input: SpecMarkdownInput): string {
  const { projectName, sections, dataModel, apiSpec, frontend, unitTests = [] } =
    input;
  const lines: string[] = [];

  lines.push(`# Especificación del producto: ${projectName}`);
  lines.push("");
  lines.push(
    "> Documento autocontenido generado por Ideator. Una IA externa debe poder implementar el producto sin recuperar el historial conversacional.",
  );
  lines.push("");

  lines.push("## 1. Problema y contexto");
  lines.push("");
  lines.push(`**Problema:** ${clipText(sections.problema)}`);
  lines.push("");
  lines.push(`**Contexto:** ${clipText(sections.contexto)}`);
  lines.push("");
  lines.push(
    `**Situación actual:** ${clipText(sections.situacionActual || "_n/d_")}`,
  );
  lines.push("");
  lines.push(`**Necesidad:** ${clipText(sections.necesidad)}`);
  lines.push("");
  lines.push(
    `**Resultados esperados:** ${clipText(sections.resultadosEsperados)}`,
  );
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
  lines.push(clipText(sections.recorridoPrincipal || "_n/d_"));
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
    lines.push(`- **${label}:** ${clipText(value, 200)}`);
  }
  lines.push("");

  lines.push("## 5. Modelo de datos");
  lines.push("");
  lines.push(clipText(dataModel.explanation, 320));
  lines.push("");
  for (const entity of takeEntities(dataModel.entities)) {
    lines.push(`### Entidad \`${entity.name}\``);
    lines.push("");
    lines.push(clipText(entity.justification, 200));
    lines.push("");
    lines.push("| Atributo | Tipo | PK | FK | Required | Unique |");
    lines.push("|---|---|---|---|---|---|");
    for (const attr of takeAttrs(entity.attributes)) {
      lines.push(
        `| ${attr.name} | ${attr.type} | ${attr.isPk ? "sí" : ""} | ${attr.isFk ? "sí" : ""} | ${attr.required ? "sí" : ""} | ${attr.unique ? "sí" : ""} |`,
      );
    }
    lines.push("");
  }
  if (dataModel.relations.length) {
    lines.push("### Relaciones");
    lines.push("");
    for (const rel of dataModel.relations.slice(0, 20)) {
      const from = dataModel.entities.find((e) => e.id === rel.fromEntityId)?.name;
      const to = dataModel.entities.find((e) => e.id === rel.toEntityId)?.name;
      lines.push(
        `- ${from ?? rel.fromEntityId} → ${to ?? rel.toEntityId} (${rel.cardinality}): ${clipText(rel.label, 80)}`,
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
  lines.push(clipText(apiSpec.explanation, 320));
  lines.push("");
  for (const ep of takeEndpoints(apiSpec.endpoints)) {
    lines.push(`### \`${ep.method} ${ep.path}\` — ${ep.operation}`);
    lines.push("");
    lines.push(clipText(ep.summary, 200));
    lines.push("");
    lines.push(`- Auth: ${ep.requiresAuth ? "sí" : "no"}`);
    lines.push(
      `- Authz de proyecto: ${ep.requiresProjectAccess ? "sí (401/403)" : "no"}`,
    );
    lines.push(`- Origen MVP: ${clipText(ep.mvpSource, 80)}`);
    if (ep.requestBody) {
      lines.push(`- Request body: \`${clipText(ep.requestBody, 240)}\``);
    }
    if (ep.params.length) {
      lines.push("- Parámetros:");
      for (const p of ep.params.slice(0, 8)) {
        lines.push(
          `  - \`${p.in}:${p.name}\` (${p.type}${p.required ? ", required" : ""})`,
        );
      }
    }
    lines.push("- Respuestas:");
    for (const r of ep.responses.slice(0, 6)) {
      const body = r.bodySchema ? ` \`${clipText(r.bodySchema, 160)}\`` : "";
      lines.push(`  - **${r.status}** — ${clipText(r.description, 120)}${body}`);
    }
    lines.push("");
  }

  lines.push("## 7. Interfaz (pantallas)");
  lines.push("");
  lines.push(clipText(frontend.explanation, 320));
  lines.push("");
  lines.push("### Pantallas");
  lines.push("");
  for (const screen of takeScreens(frontend.screens)) {
    lines.push(
      `- **${screen.name}** (\`${screen.route}\`, ${screen.kind}) — ${clipText(screen.purpose, 160)}. Roles: ${screen.rolesAllowed.join(", ")}.`,
    );
  }
  lines.push("");
  lines.push("### Matriz acción → endpoint → rol");
  lines.push("");
  lines.push("| Pantalla | Acción | Endpoint | Roles |");
  lines.push("|---|---|---|---|");
  for (const row of takeMatrix(frontend.actionMatrix)) {
    const screen =
      frontend.screens.find((s) => s.id === row.screenId)?.name ?? row.screenId;
    const endpoint =
      row.endpointMethod && row.endpointPath
        ? `${row.endpointMethod} ${row.endpointPath}`
        : "—";
    lines.push(
      `| ${screen} | ${clipText(row.actionLabel, 60)} | ${endpoint} | ${row.rolesAllowed.join(", ")} |`,
    );
  }
  lines.push("");
  lines.push("### Mapa de navegación (Mermaid)");
  lines.push("");
  lines.push("```mermaid");
  lines.push(toMermaidScreenMap(frontend));
  lines.push("```");
  lines.push("");

  lines.push("## 8. Pruebas unitarias sugeridas");
  lines.push("");
  if (!unitTests.length) {
    lines.push(
      "_Sin casos cargados en Ideator. Usa «Sugerir» o agrega pruebas en Revisión/Export antes de regenerar._",
    );
  } else {
    lines.push(
      "Casos acordados en Ideator para guiar la implementación (Vitest/Jest u equivalente). Prioriza auth, contratos API y reglas de dominio.",
    );
    lines.push("");
    const capped = unitTests.slice(0, 24);
    for (const test of capped) {
      lines.push(`### ${clipText(test.title, 100)}`);
      lines.push("");
      lines.push(`- Foco: \`${test.focus}\` · Origen: ${test.source}`);
      lines.push(`- ${clipText(test.description, 320)}`);
      lines.push("");
    }
    if (unitTests.length > capped.length) {
      lines.push(
        `_… (+${unitTests.length - capped.length} casos omitidos en export; ver Ideator)._`,
      );
      lines.push("");
    }
  }
  lines.push("");

  lines.push("---");
  lines.push("");
  lines.push(
    "_Fin de la especificación. Ver también el documento de Arquitectura del mismo proyecto._",
  );
  lines.push("");

  return lines.join("\n");
}

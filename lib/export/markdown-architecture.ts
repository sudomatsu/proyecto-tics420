import type { ArchitectureSpecDocument } from "@/lib/architecture/schema";
import { toMermaidComponents } from "@/lib/architecture/mermaid";

export type ArchitectureMarkdownInput = {
  projectName: string;
  architecture: ArchitectureSpecDocument;
};

export function generateArchitectureMarkdown(
  input: ArchitectureMarkdownInput,
): string {
  const { projectName, architecture } = input;
  const selected =
    architecture.catalog.find((o) => o.id === architecture.selectedId) ??
    architecture.catalog[0];
  const lines: string[] = [];

  lines.push(`# Arquitectura tecnológica: ${projectName}`);
  lines.push("");
  lines.push(
    "> Documento autocontenido de decisiones técnicas y operacionales. No debe contradecir la Especificación del producto.",
  );
  lines.push("");
  lines.push(architecture.explanation);
  lines.push("");

  lines.push("## 1. Arquitectura seleccionada");
  lines.push("");
  if (selected) {
    lines.push(`**Nombre:** ${selected.name}`);
    lines.push("");
    lines.push(`**Origen:** ${selected.origin === "team" ? "equipo" : "base"}`);
    lines.push("");
    lines.push(`**Ajuste (score):** ${selected.fitScore}`);
    lines.push("");
    lines.push(`**Justificación:** ${selected.fitReason}`);
    lines.push("");
    lines.push("### Ventajas");
    for (const p of selected.pros) lines.push(`- ${p}`);
    lines.push("");
    lines.push("### Límites");
    for (const c of selected.cons) lines.push(`- ${c}`);
    lines.push("");
  }

  lines.push("## 2. Catálogo comparado (5 opciones)");
  lines.push("");
  lines.push("| Opción | Origen | Persistencia | Backend | Frontend | Score |");
  lines.push("|---|---|---|---|---|---|");
  for (const opt of architecture.catalog) {
    const mark = opt.id === architecture.selectedId ? " ✓" : "";
    lines.push(
      `| ${opt.name}${mark} | ${opt.origin} | ${opt.persistence} | ${opt.backend} | ${opt.frontend} | ${opt.fitScore} |`,
    );
  }
  lines.push("");

  lines.push("## 3. Stack operable");
  lines.push("");
  lines.push(`- **Persistencia:** ${architecture.stack.persistence}`);
  lines.push(`- **Backend:** ${architecture.stack.backend}`);
  lines.push(`- **Frontend:** ${architecture.stack.frontend}`);
  lines.push(`- **Comunicación:** ${architecture.stack.communication}`);
  lines.push(`- **Docker / contenedores:** ${architecture.stack.docker}`);
  lines.push("");

  lines.push("### Componentes");
  lines.push("");
  for (const c of architecture.stack.components) {
    lines.push(`- **${c.name}:** ${c.role}`);
  }
  lines.push("");
  lines.push("### Diagrama de componentes (Mermaid)");
  lines.push("");
  lines.push("```mermaid");
  lines.push(toMermaidComponents(architecture));
  lines.push("```");
  lines.push("");

  lines.push("## 4. Ambientes y configuración");
  lines.push("");
  for (const env of architecture.stack.environments) {
    lines.push(`### ${env.name}`);
    lines.push("");
    lines.push(`${env.purpose}`);
    lines.push("");
    lines.push(`_${env.notes}_`);
    lines.push("");
  }

  lines.push("### Variables de entorno (sin secretos/valores)");
  lines.push("");
  lines.push("| Variable | Secreto | Ambientes | Propósito |");
  lines.push("|---|---|---|---|");
  for (const v of architecture.stack.envVars) {
    lines.push(
      `| \`${v.name}\` | ${v.secret ? "sí" : "no"} | ${v.environments.join(", ")} | ${v.purpose} |`,
    );
  }
  lines.push("");

  lines.push("## 5. Identidad, autorización y amenazas");
  lines.push("");
  lines.push(`**Identidad:** ${architecture.security.identity}`);
  lines.push("");
  lines.push(`**Sesión / token:** ${architecture.security.sessionOrToken}`);
  lines.push("");
  lines.push(`**SSO:** ${architecture.security.sso}`);
  lines.push("");
  lines.push(
    `**Autorización por proyecto:** ${architecture.security.projectAuthorization}`,
  );
  lines.push("");
  lines.push("### Amenazas consideradas");
  for (const t of architecture.security.threats) lines.push(`- ${t}`);
  lines.push("");

  lines.push("## 6. Observabilidad");
  lines.push("");
  lines.push(`**Logging:** ${architecture.observability.logging}`);
  lines.push("");
  lines.push(`**Métricas:** ${architecture.observability.metrics}`);
  lines.push("");
  lines.push(`**Trazabilidad:** ${architecture.observability.tracing}`);
  lines.push("");
  lines.push(`**Monitoreo:** ${architecture.observability.monitoring}`);
  lines.push("");
  lines.push("### Health checks");
  for (const h of architecture.observability.healthChecks) lines.push(`- ${h}`);
  lines.push("");

  lines.push("---");
  lines.push("");
  lines.push(
    "_Fin de la arquitectura. Debe implementarse de forma coherente con la Especificación del producto._",
  );
  lines.push("");

  return lines.join("\n");
}

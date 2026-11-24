import type { ArchitectureSpecDocument } from "@/lib/architecture/schema";
import { toMermaidComponents } from "@/lib/architecture/mermaid";
import { clipText } from "./markdown-compact";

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
  lines.push(clipText(architecture.explanation, 400));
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
    lines.push(`**Justificación:** ${clipText(selected.fitReason, 280)}`);
    lines.push("");
    lines.push("### Ventajas");
    for (const p of selected.pros.slice(0, 6)) {
      lines.push(`- ${clipText(p, 160)}`);
    }
    lines.push("");
    lines.push("### Límites");
    for (const c of selected.cons.slice(0, 6)) {
      lines.push(`- ${clipText(c, 160)}`);
    }
    lines.push("");
  }

  lines.push("## 2. Catálogo comparado (5 opciones)");
  lines.push("");
  lines.push("| Opción | Origen | Persistencia | Backend | Frontend | Score |");
  lines.push("|---|---|---|---|---|---|");
  for (const opt of architecture.catalog.slice(0, 5)) {
    const mark = opt.id === architecture.selectedId ? " ✓" : "";
    lines.push(
      `| ${opt.name}${mark} | ${opt.origin} | ${clipText(opt.persistence, 40)} | ${clipText(opt.backend, 40)} | ${clipText(opt.frontend, 40)} | ${opt.fitScore} |`,
    );
  }
  lines.push("");

  lines.push("## 3. Stack operable");
  lines.push("");
  lines.push(`- **Persistencia:** ${clipText(architecture.stack.persistence, 120)}`);
  lines.push(`- **Backend:** ${clipText(architecture.stack.backend, 120)}`);
  lines.push(`- **Frontend:** ${clipText(architecture.stack.frontend, 120)}`);
  lines.push(
    `- **Comunicación:** ${clipText(architecture.stack.communication, 120)}`,
  );
  lines.push(`- **Docker / contenedores:** ${clipText(architecture.stack.docker, 120)}`);
  lines.push("");

  lines.push("### Componentes");
  lines.push("");
  for (const c of architecture.stack.components.slice(0, 12)) {
    lines.push(`- **${c.name}:** ${clipText(c.role, 160)}`);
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
  for (const env of architecture.stack.environments.slice(0, 3)) {
    lines.push(`### ${env.name}`);
    lines.push("");
    lines.push(clipText(env.purpose, 200));
    lines.push("");
    lines.push(`_${clipText(env.notes, 160)}_`);
    lines.push("");
  }

  lines.push("### Variables de entorno (sin secretos/valores)");
  lines.push("");
  lines.push("| Variable | Secreto | Ambientes | Propósito |");
  lines.push("|---|---|---|---|");
  for (const v of architecture.stack.envVars.slice(0, 20)) {
    lines.push(
      `| \`${v.name}\` | ${v.secret ? "sí" : "no"} | ${v.environments.join(", ")} | ${clipText(v.purpose, 100)} |`,
    );
  }
  lines.push("");

  lines.push("## 5. Identidad, autorización y amenazas");
  lines.push("");
  lines.push(`**Identidad:** ${clipText(architecture.security.identity, 160)}`);
  lines.push("");
  lines.push(
    `**Sesión / token:** ${clipText(architecture.security.sessionOrToken, 160)}`,
  );
  lines.push("");
  lines.push(`**SSO:** ${clipText(architecture.security.sso, 160)}`);
  lines.push("");
  lines.push(
    `**Autorización por proyecto:** ${clipText(architecture.security.projectAuthorization, 200)}`,
  );
  lines.push("");
  lines.push("### Amenazas consideradas");
  for (const t of architecture.security.threats.slice(0, 8)) {
    lines.push(`- ${clipText(t, 160)}`);
  }
  lines.push("");

  lines.push("## 6. Observabilidad");
  lines.push("");
  lines.push(`**Logging:** ${clipText(architecture.observability.logging, 160)}`);
  lines.push("");
  lines.push(`**Métricas:** ${clipText(architecture.observability.metrics, 160)}`);
  lines.push("");
  lines.push(
    `**Trazabilidad:** ${clipText(architecture.observability.tracing, 160)}`,
  );
  lines.push("");
  lines.push(
    `**Monitoreo:** ${clipText(architecture.observability.monitoring, 160)}`,
  );
  lines.push("");
  lines.push("### Health checks");
  for (const h of architecture.observability.healthChecks.slice(0, 8)) {
    lines.push(`- ${clipText(h, 120)}`);
  }
  lines.push("");

  lines.push("---");
  lines.push("");
  lines.push(
    "_Fin de la arquitectura. Debe implementarse de forma coherente con la Especificación del producto._",
  );
  lines.push("");

  return lines.join("\n");
}

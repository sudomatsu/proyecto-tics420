import type { DataModelDocument } from "./schema";

export function toMermaidEr(doc: DataModelDocument): string {
  const lines: string[] = ["erDiagram"];

  for (const entity of doc.entities) {
    lines.push(`  ${sanitize(entity.name)} {`);
    for (const attr of entity.attributes) {
      const keys: string[] = [];
      if (attr.isPk) keys.push("PK");
      if (attr.isFk) keys.push("FK");
      const keySuffix = keys.length ? ` ${keys.join(",")}` : "";
      lines.push(
        `    ${attr.type} ${sanitizeAttr(attr.name)}${keySuffix}`,
      );
    }
    lines.push("  }");
  }

  for (const rel of doc.relations) {
    const from = doc.entities.find((e) => e.id === rel.fromEntityId);
    const to = doc.entities.find((e) => e.id === rel.toEntityId);
    if (!from || !to) continue;
    const connector =
      rel.cardinality === "1:1"
        ? "||--||"
        : rel.cardinality === "N:M"
          ? "}o--o{"
          : "||--o{";
    lines.push(
      `  ${sanitize(from.name)} ${connector} ${sanitize(to.name)} : "${escapeLabel(rel.label)}"`,
    );
  }

  return lines.join("\n");
}

function sanitize(name: string) {
  return name.replace(/[^a-zA-Z0-9_]/g, "_");
}

function sanitizeAttr(name: string) {
  return name.replace(/[^a-zA-Z0-9_]/g, "_");
}

function escapeLabel(label: string) {
  return label.replace(/"/g, "'");
}

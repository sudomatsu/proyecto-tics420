import {
  isSqlType,
  type DataModelDocument,
} from "./schema";

export type ValidationIssue = {
  code: string;
  message: string;
};

export function validateDataModel(doc: DataModelDocument): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!doc.explanation.trim()) {
    issues.push({
      code: "explanation_empty",
      message: "La explicación general del modelo es obligatoria",
    });
  }

  if (doc.entities.length === 0) {
    issues.push({
      code: "entities_empty",
      message: "El modelo debe tener al menos una entidad",
    });
    return issues;
  }

  const entityById = new Map(doc.entities.map((e) => [e.id, e]));
  const entityByName = new Map(
    doc.entities.map((e) => [e.name.toLowerCase(), e]),
  );
  const names = new Set<string>();

  for (const entity of doc.entities) {
    if (!entity.name.trim()) {
      issues.push({
        code: "entity_name_empty",
        message: `Entidad ${entity.id} sin nombre`,
      });
    }
    const key = entity.name.toLowerCase();
    if (names.has(key)) {
      issues.push({
        code: "entity_duplicate",
        message: `Entidad duplicada: ${entity.name}`,
      });
    }
    names.add(key);

    if (!entity.justification.trim()) {
      issues.push({
        code: "justification_empty",
        message: `La entidad ${entity.name} debe justificar su origen funcional`,
      });
    }

    const pks = entity.attributes.filter((a) => a.isPk);
    if (pks.length !== 1) {
      issues.push({
        code: "pk_count",
        message: `La entidad ${entity.name} debe tener exactamente una PK`,
      });
    }

    const attrNames = new Set<string>();
    for (const attr of entity.attributes) {
      if (!attr.name.trim()) {
        issues.push({
          code: "attr_name_empty",
          message: `Atributo sin nombre en ${entity.name}`,
        });
      }
      if (attrNames.has(attr.name.toLowerCase())) {
        issues.push({
          code: "attr_duplicate",
          message: `Atributo duplicado ${attr.name} en ${entity.name}`,
        });
      }
      attrNames.add(attr.name.toLowerCase());

      if (!isSqlType(attr.type)) {
        issues.push({
          code: "attr_type",
          message: `Tipo inválido ${attr.type} en ${entity.name}.${attr.name}`,
        });
      }

      if (attr.isFk) {
        if (!attr.referencesEntity || !attr.referencesAttr) {
          issues.push({
            code: "fk_incomplete",
            message: `FK incompleta en ${entity.name}.${attr.name}`,
          });
        } else {
          const target = entityByName.get(attr.referencesEntity.toLowerCase());
          if (!target) {
            issues.push({
              code: "fk_target_missing",
              message: `FK ${entity.name}.${attr.name} apunta a entidad inexistente ${attr.referencesEntity}`,
            });
          } else {
            const targetAttr = target.attributes.find(
              (a) => a.name === attr.referencesAttr,
            );
            if (!targetAttr) {
              issues.push({
                code: "fk_attr_missing",
                message: `FK ${entity.name}.${attr.name} apunta a atributo inexistente ${attr.referencesEntity}.${attr.referencesAttr}`,
              });
            }
          }
        }
      }
    }
  }

  for (const rel of doc.relations) {
    if (!entityById.has(rel.fromEntityId) || !entityById.has(rel.toEntityId)) {
      issues.push({
        code: "relation_entities",
        message: `Relación ${rel.id} referencia entidades inexistentes`,
      });
    }
    if (!["1:1", "1:N", "N:M"].includes(rel.cardinality)) {
      issues.push({
        code: "relation_cardinality",
        message: `Cardinalidad inválida en relación ${rel.id}`,
      });
    }
  }

  return issues;
}

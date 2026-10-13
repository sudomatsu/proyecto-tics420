import type { DefinitionSections } from "@/lib/definition/schema";
import {
  normalizeEntityName,
  slugId,
  type DataAttribute,
  type DataEntity,
  type DataModelDocument,
  type DataRelation,
} from "./schema";

function pkAttr(): DataAttribute {
  return {
    name: "id",
    type: "uuid",
    isPk: true,
    isFk: false,
    required: true,
    unique: true,
    indexed: true,
  };
}

function timestampAttr(name = "created_at"): DataAttribute {
  return {
    name,
    type: "timestamptz",
    isPk: false,
    isFk: false,
    required: true,
    unique: false,
    indexed: false,
  };
}

function fkAttr(entityName: string, attr = "id"): DataAttribute {
  return {
    name: `${entityName.toLowerCase()}_id`,
    type: "uuid",
    isPk: false,
    isFk: true,
    required: true,
    unique: false,
    indexed: true,
    referencesEntity: entityName,
    referencesAttr: attr,
  };
}

function textAttr(
  name: string,
  opts: Partial<DataAttribute> = {},
): DataAttribute {
  return {
    name,
    type: opts.type ?? "text",
    isPk: false,
    isFk: false,
    required: opts.required ?? true,
    unique: opts.unique ?? false,
    indexed: opts.indexed ?? false,
    ...opts,
  };
}

export function generateDataModel(
  sections: DefinitionSections,
): DataModelDocument {
  const entities: DataEntity[] = [];
  const relations: DataRelation[] = [];

  const userEntity: DataEntity = {
    id: "ent_user",
    name: "User",
    justification:
      "Usuarios objetivo de la definición funcional; base de autenticación y auditoría.",
    attributes: [
      pkAttr(),
      textAttr("email", { unique: true, indexed: true, type: "varchar" }),
      textAttr("name", { required: false }),
      timestampAttr(),
    ],
  };
  entities.push(userEntity);

  if (sections.esMultiUsuario === "si") {
    const roleEntity: DataEntity = {
      id: "ent_role",
      name: "Role",
      justification:
        "La definición indica producto multi-usuario con roles diferenciados.",
      attributes: [
        pkAttr(),
        textAttr("code", { unique: true, indexed: true, type: "varchar" }),
        textAttr("name", { type: "varchar" }),
        timestampAttr(),
      ],
    };
    const membershipEntity: DataEntity = {
      id: "ent_membership",
      name: "Membership",
      justification:
        "Asocia usuarios a roles para soportar permisos del recorrido colaborativo.",
      attributes: [
        pkAttr(),
        fkAttr("User"),
        fkAttr("Role"),
        timestampAttr(),
      ],
    };
    entities.push(roleEntity, membershipEntity);
    relations.push(
      {
        id: "rel_user_membership",
        fromEntityId: userEntity.id,
        toEntityId: membershipEntity.id,
        cardinality: "1:N",
        label: "tiene membresías",
      },
      {
        id: "rel_role_membership",
        fromEntityId: roleEntity.id,
        toEntityId: membershipEntity.id,
        cardinality: "1:N",
        label: "asignado en",
      },
    );
  }

  const featureSources = [
    ...sections.mvpIncluye.map((item) => ({
      source: "MVP incluye",
      label: item,
    })),
    ...sections.requisitosFuncionales.slice(0, 6).map((item) => ({
      source: "Requisito funcional",
      label: item,
    })),
  ];

  const seen = new Set(entities.map((e) => e.name.toLowerCase()));

  for (const feature of featureSources) {
    const name = normalizeEntityName(feature.label);
    const key = name.toLowerCase();
    if (
      seen.has(key) ||
      key === "user" ||
      key === "role" ||
      key === "membership"
    ) {
      continue;
    }
    seen.add(key);

    const entity: DataEntity = {
      id: slugId("ent", name),
      name,
      justification: `${feature.source}: "${feature.label}". Soporta el recorrido: ${sections.recorridoPrincipal.slice(0, 120) || "recorrido principal del MVP"}.`,
      attributes: [
        pkAttr(),
        textAttr("name", { type: "varchar" }),
        textAttr("description", { required: false }),
        fkAttr("User"),
        timestampAttr(),
        timestampAttr("updated_at"),
      ],
    };
    entities.push(entity);
    relations.push({
      id: slugId("rel", `${name}_user`),
      fromEntityId: userEntity.id,
      toEntityId: entity.id,
      cardinality: "1:N",
      label: "crea/gestiona",
    });
  }

  if (sections.esMultiUsuario === "si" && entities.length > 2) {
    const domain = entities.find(
      (e) => !["User", "Role", "Membership"].includes(e.name),
    );
    if (domain) {
      const shareName = `${domain.name}Share`;
      const share: DataEntity = {
        id: slugId("ent", shareName),
        name: shareName,
        justification: `Colaboración multi-usuario sobre ${domain.name}, alineada a permisos de la definición.`,
        attributes: [
          pkAttr(),
          fkAttr(domain.name),
          fkAttr("User"),
          textAttr("permission", { type: "varchar" }),
          timestampAttr(),
        ],
      };
      entities.push(share);
      relations.push(
        {
          id: slugId("rel", `${shareName}_entity`),
          fromEntityId: domain.id,
          toEntityId: share.id,
          cardinality: "1:N",
          label: "compartido con",
        },
        {
          id: slugId("rel", `${shareName}_user`),
          fromEntityId: userEntity.id,
          toEntityId: share.id,
          cardinality: "1:N",
          label: "participa en",
        },
      );
    }
  }

  if (entities.length === 1) {
    const name = normalizeEntityName(sections.necesidad || "ProductItem");
    const entity: DataEntity = {
      id: slugId("ent", name),
      name,
      justification: `Derivada de la necesidad: "${sections.necesidad || "producto base"}".`,
      attributes: [
        pkAttr(),
        textAttr("title", { type: "varchar" }),
        textAttr("status", { type: "varchar", indexed: true }),
        fkAttr("User"),
        timestampAttr(),
      ],
    };
    entities.push(entity);
    relations.push({
      id: slugId("rel", `${name}_user`),
      fromEntityId: userEntity.id,
      toEntityId: entity.id,
      cardinality: "1:N",
      label: "posee",
    });
  }

  const explanation = [
    "Propuesta automática de modelo físico coherente con la definición funcional aprobada.",
    `Problema: ${sections.problema.slice(0, 160) || "(sin detalle)"}.`,
    `Necesidad: ${sections.necesidad.slice(0, 160) || "(sin detalle)"}.`,
    sections.esMultiUsuario === "si"
      ? "Se incluyen Role y Membership porque el producto es multi-usuario."
      : "Modelo orientado a un usuario principal (sin roles diferenciados).",
    `El recorrido principal (“${sections.recorridoPrincipal.slice(0, 120) || "n/d"}”) motiva las entidades de dominio y sus FKs hacia User.`,
    "Cada entidad incluye PK uuid, timestamps y restricciones de unicidad/índices donde aplica integridad.",
  ].join(" ");

  return { explanation, entities, relations };
}

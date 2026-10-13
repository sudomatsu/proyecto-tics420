export const SQL_TYPES = [
  "uuid",
  "text",
  "varchar",
  "int",
  "bigint",
  "boolean",
  "timestamptz",
  "date",
  "numeric",
  "jsonb",
] as const;

export type SqlType = (typeof SQL_TYPES)[number];

export type Cardinality = "1:1" | "1:N" | "N:M";

export type DataAttribute = {
  name: string;
  type: SqlType;
  isPk: boolean;
  isFk: boolean;
  required: boolean;
  unique: boolean;
  indexed: boolean;
  referencesEntity?: string;
  referencesAttr?: string;
};

export type DataEntity = {
  id: string;
  name: string;
  justification: string;
  attributes: DataAttribute[];
};

export type DataRelation = {
  id: string;
  fromEntityId: string;
  toEntityId: string;
  cardinality: Cardinality;
  label: string;
};

export type DataModelDocument = {
  explanation: string;
  entities: DataEntity[];
  relations: DataRelation[];
};

export function isSqlType(value: string): value is SqlType {
  return (SQL_TYPES as readonly string[]).includes(value);
}

export function normalizeEntityName(raw: string) {
  const cleaned = raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9\s_]/g, " ")
    .trim();
  if (!cleaned) return "Entity";
  const parts = cleaned.split(/[\s_]+/).filter(Boolean);
  const pascal = parts
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join("");
  return pascal || "Entity";
}

export function slugId(prefix: string, name: string) {
  return `${prefix}_${normalizeEntityName(name).toLowerCase()}`;
}

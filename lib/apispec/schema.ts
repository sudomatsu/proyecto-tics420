export const HTTP_METHODS = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
] as const;

export type HttpMethod = (typeof HTTP_METHODS)[number];

export type ApiParamLocation = "path" | "query" | "header" | "body";

export type ApiParam = {
  name: string;
  in: ApiParamLocation;
  type: string;
  required: boolean;
  validation?: string;
};

export type ApiResponse = {
  status: number;
  description: string;
  bodySchema?: string;
};

export type ApiEndpoint = {
  id: string;
  method: HttpMethod;
  path: string;
  operation: string;
  summary: string;
  requiresAuth: boolean;
  requiresProjectAccess: boolean;
  relatedEntityIds: string[];
  mvpSource: string;
  params: ApiParam[];
  requestBody?: string;
  responses: ApiResponse[];
};

export type ApiSpecDocument = {
  explanation: string;
  endpoints: ApiEndpoint[];
};

export function isHttpMethod(value: string): value is HttpMethod {
  return (HTTP_METHODS as readonly string[]).includes(value);
}

export function pluralizeResource(entityName: string) {
  const lower = entityName
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase();
  if (lower.endsWith("y") && !/[aeiou]y$/i.test(lower)) {
    return `${lower.slice(0, -1)}ies`;
  }
  if (lower.endsWith("s")) return lower;
  return `${lower}s`;
}

export function camelOperation(prefix: string, entityName: string) {
  return `${prefix}${entityName}`;
}

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION"
  | "UNPROCESSABLE"
  | "SERVICE_UNAVAILABLE";

export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;

  constructor(code: ApiErrorCode, message: string, status: number) {
    super(message);
    this.name = "AppError";
    this.code = code;
    this.status = status;
  }
}

export function unauthorized(message = "Unauthorized") {
  return new AppError("UNAUTHORIZED", message, 401);
}

export function forbidden(message = "Forbidden") {
  return new AppError("FORBIDDEN", message, 403);
}

export function notFound(message = "Not found") {
  return new AppError("NOT_FOUND", message, 404);
}

export function conflict(message = "Conflict") {
  return new AppError("CONFLICT", message, 409);
}

export function validation(message: string) {
  return new AppError("VALIDATION", message, 400);
}

export function unprocessable(message: string) {
  return new AppError("UNPROCESSABLE", message, 422);
}

export function serviceUnavailable(message: string) {
  return new AppError("SERVICE_UNAVAILABLE", message, 503);
}

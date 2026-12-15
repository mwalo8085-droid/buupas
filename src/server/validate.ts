import { badRequest } from "./http";

type StringOptions = {
  min?: number;
  max?: number;
  pattern?: RegExp;
  patternMessage?: string;
};

type NumberOptions = {
  min?: number;
  max?: number;
  integer?: boolean;
};

function fieldError(field: string, message: string): never {
  throw badRequest(message, { field });
}

export function requiredString(
  body: Record<string, unknown>,
  field: string,
  options: StringOptions = {},
): string {
  const value = body[field];
  if (typeof value !== "string") {
    fieldError(field, `"${field}" is required and must be a string.`);
  }
  const trimmed = value.trim();
  const min = options.min ?? 1;
  const max = options.max ?? 500;
  if (trimmed.length < min) {
    fieldError(field, `"${field}" must be at least ${min} character${min === 1 ? "" : "s"}.`);
  }
  if (trimmed.length > max) {
    fieldError(field, `"${field}" must be at most ${max} characters.`);
  }
  if (options.pattern && !options.pattern.test(trimmed)) {
    fieldError(field, options.patternMessage ?? `"${field}" has an invalid format.`);
  }
  return trimmed;
}

export function optionalString(
  body: Record<string, unknown>,
  field: string,
  options: StringOptions = {},
): string | null {
  const value = body[field];
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    fieldError(field, `"${field}" must be a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  if (options.min !== undefined && trimmed.length < options.min) {
    fieldError(field, `"${field}" must be at least ${options.min} characters.`);
  }
  if (options.max !== undefined && trimmed.length > options.max) {
    fieldError(field, `"${field}" must be at most ${options.max} characters.`);
  }
  return trimmed;
}

export function requiredNumber(
  body: Record<string, unknown>,
  field: string,
  options: NumberOptions = {},
): number {
  const value = body[field];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fieldError(field, `"${field}" is required and must be a number.`);
  }
  if (options.integer !== false && !Number.isInteger(value)) {
    fieldError(field, `"${field}" must be a whole number.`);
  }
  if (options.min !== undefined && value < options.min) {
    fieldError(field, `"${field}" must be at least ${options.min}.`);
  }
  if (options.max !== undefined && value > options.max) {
    fieldError(field, `"${field}" must be at most ${options.max}.`);
  }
  return value;
}

export function optionalNumber(
  body: Record<string, unknown>,
  field: string,
  options: NumberOptions = {},
): number | undefined {
  const value = body[field];
  if (value === undefined || value === null) return undefined;
  return requiredNumber(body, field, options);
}

export function requiredEnum<T extends string>(
  body: Record<string, unknown>,
  field: string,
  values: readonly T[],
): T {
  const value = body[field];
  if (typeof value !== "string" || !values.includes(value as T)) {
    fieldError(field, `"${field}" must be one of: ${values.join(", ")}.`);
  }
  return value as T;
}

export function requiredArray(
  body: Record<string, unknown>,
  field: string,
  options: { min?: number; max?: number } = {},
): unknown[] {
  const value = body[field];
  if (!Array.isArray(value)) {
    fieldError(field, `"${field}" is required and must be an array.`);
  }
  if (options.min !== undefined && value.length < options.min) {
    fieldError(field, `"${field}" must contain at least ${options.min} item(s).`);
  }
  if (options.max !== undefined && value.length > options.max) {
    fieldError(field, `"${field}" must contain at most ${options.max} items.`);
  }
  return value;
}

export function requiredObject(
  body: Record<string, unknown>,
  field: string,
): Record<string, unknown> {
  const value = body[field];
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fieldError(field, `"${field}" is required and must be an object.`);
  }
  return value as Record<string, unknown>;
}

export function requiredEmail(body: Record<string, unknown>, field: string): string {
  const value = requiredString(body, field, { max: 254 });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    fieldError(field, `"${field}" must be a valid email address.`);
  }
  return value.toLowerCase();
}

export function optionalEmail(body: Record<string, unknown>, field: string): string | null {
  if (body[field] === undefined || body[field] === null || body[field] === "") return null;
  return requiredEmail(body, field);
}

export function requiredDate(body: Record<string, unknown>, field: string): string {
  const value = requiredString(body, field, {
    pattern: /^\d{4}-\d{2}-\d{2}$/,
    patternMessage: `"${field}" must use the YYYY-MM-DD format.`,
  });
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    fieldError(field, `"${field}" must be a valid calendar date.`);
  }
  return value;
}

export function requiredCurrencyAmount(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value <= 0) {
    fieldError(field, `"${field}" must be a positive amount in minor currency units.`);
  }
  return value;
}


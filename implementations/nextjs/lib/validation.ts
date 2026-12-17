import { validationError } from "./errors";

export type Errors = Record<string, string[]>;

export const BLANK = "can't be blank";
export const INVALID = "is invalid";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD = 8;

export function addError(errors: Errors, key: string, message: string) {
  (errors[key] ??= []).push(message);
}

export function throwIfErrors(errors: Errors) {
  if (Object.keys(errors).length > 0) throw validationError(errors);
}

/** Reads `body[key]` as an object, e.g. the `user` wrapper of a request body. */
export function wrapper(body: unknown, key: string): Record<string, unknown> {
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const inner = (body as Record<string, unknown>)[key];
    if (inner && typeof inner === "object" && !Array.isArray(inner)) return inner as Record<string, unknown>;
  }
  throw validationError({ [key]: [BLANK] });
}

export const has = (obj: Record<string, unknown>, key: string) => Object.prototype.hasOwnProperty.call(obj, key);

/** A required, non-blank string; records "can't be blank" otherwise. */
export function requiredString(obj: Record<string, unknown>, key: string, errors: Errors): string {
  const value = obj[key];
  if (typeof value !== "string" || value.trim() === "") {
    addError(errors, key, BLANK);
    return "";
  }
  return value;
}

export function checkEmail(email: string, errors: Errors, key = "email") {
  if (email && !EMAIL.test(email)) addError(errors, key, INVALID);
}

export function checkPassword(password: string, errors: Errors) {
  if (password && password.length < MIN_PASSWORD) {
    addError(errors, "password", `is too short (minimum is ${MIN_PASSWORD} characters)`);
  }
}

/** A nullable string where "" means null (bio, image). */
export function nullableString(obj: Record<string, unknown>, key: string, errors: Errors): string | null {
  const value = obj[key];
  if (value === null || value === "") return null;
  if (typeof value !== "string") {
    addError(errors, key, INVALID);
    return null;
  }
  return value.trim() === "" ? null : value;
}

/** A list of tags: trimmed, without blanks and duplicates, in the given order. */
export function tagList(value: unknown, errors: Errors): string[] {
  if (!Array.isArray(value) || value.some((t) => typeof t !== "string")) {
    addError(errors, "tagList", "must be a list of strings");
    return [];
  }
  return [...new Set((value as string[]).map((t) => t.trim()).filter(Boolean))];
}

export function intParam(value: string | null | undefined, fallback: number, min: number, max: number): number {
  if (value === null || value === undefined || value === "") return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < min) throw validationError({ query: [INVALID] });
  return Math.min(n, max);
}

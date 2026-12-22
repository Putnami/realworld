import { ConduitError, unprocessable } from './errors';

/** The raw JSON object under `key` of a request body, such as `user` of `{"user": {...}}`. */
export function envelope(body: unknown, key: string): Record<string, unknown> {
  const value = (body as Record<string, unknown> | undefined)?.[key];
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ConduitError(422, { [key]: ["can't be blank"] });
  }
  return value as Record<string, unknown>;
}

/** A required, non-blank string field. */
export function requiredString(input: Record<string, unknown>, field: string): string {
  const value = input[field];
  if (typeof value !== 'string' || value.trim() === '') throw unprocessable(field, "can't be blank");
  return value;
}

/** An optional string field: undefined when absent; blank when `blankAllowed`, else refused. */
export function optionalString(
  input: Record<string, unknown>,
  field: string,
  { nullable = false, blankAllowed = false } = {},
): string | null | undefined {
  if (!(field in input) || input[field] === undefined) return undefined;
  const value = input[field];
  if (value === null) {
    if (nullable) return null;
    throw unprocessable(field, "can't be blank");
  }
  if (typeof value !== 'string') throw unprocessable(field, 'is invalid');
  if (value.trim() === '') {
    if (nullable) return null;
    if (!blankAllowed) throw unprocessable(field, "can't be blank");
  }
  return value;
}

/** An optional list of tags: undefined when absent, refused when null or not a list of strings. */
export function optionalTags(input: Record<string, unknown>, field = 'tagList'): string[] | undefined {
  if (!(field in input) || input[field] === undefined) return undefined;
  const value = input[field];
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string')) throw unprocessable(field, 'is invalid');
  return normalizeTags(value as string[]);
}

/** Trimmed, non-empty, unique tags, in their first order. */
export function normalizeTags(tags: string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim()).filter((tag) => tag !== ''))];
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function checkEmail(email: string): string {
  if (!EMAIL.test(email)) throw unprocessable('email', 'is invalid');
  return email;
}

export function checkPassword(password: string): string {
  if (password.length < 8) throw unprocessable('password', 'is too short (minimum is 8 characters)');
  return password;
}

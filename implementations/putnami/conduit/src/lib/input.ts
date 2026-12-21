import { blank, DomainError, invalid } from './errors';

/** A JSON object read from an untyped body, or an empty one. */
export type Fields = Record<string, unknown>;

/** The object under `key` of a JSON body (`{ user: {...} }`), or an empty object. */
export function wrapped(body: unknown, key: string): Fields {
  if (body && typeof body === 'object' && key in body) {
    const inner = (body as Fields)[key];
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) return inner as Fields;
  }
  return {};
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A required, non-blank string field. */
export function required(fields: Fields, name: string): string {
  const value = fields[name];
  if (typeof value !== 'string' || value.trim() === '') throw blank(name);
  return value;
}

/** A required email field, checked for shape. */
export function requiredEmail(fields: Fields, name = 'email'): string {
  const value = required(fields, name).trim();
  if (!EMAIL.test(value)) throw invalid(name);
  return value;
}

/** A field that may be absent (undefined); when present it must be a non-blank string. */
export function optionalNonBlank(fields: Fields, name: string): string | undefined {
  if (!(name in fields)) return undefined;
  return required(fields, name);
}

/** A nullable text field: absent is undefined, null or "" is null. */
export function nullable(fields: Fields, name: string): string | null | undefined {
  if (!(name in fields)) return undefined;
  const value = fields[name];
  if (value === null || value === '') return null;
  if (typeof value !== 'string') throw invalid(name);
  return value;
}

/** A tag list: absent is undefined; it must otherwise be a list of strings. */
export function tagList(fields: Fields, name = 'tagList'): string[] | undefined {
  if (!(name in fields)) return undefined;
  const value = fields[name];
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== 'string')) throw invalid(name);
  return [...new Set((value as string[]).map((tag) => tag.trim()).filter((tag) => tag !== ''))];
}

/** A password of 8 characters or more (NIST 800-63B). */
export function password(value: string, name = 'password'): string {
  if (value.length < 8) throw new DomainError(422, name, 'is too short (minimum is 8 characters)');
  return value;
}

/** A positive integer query parameter, with its default and bound. */
export function intParam(value: string | null | undefined, fallback: number, max = 100): number {
  const parsed = Number.parseInt(value ?? '', 10);
  if (!Number.isFinite(parsed) || parsed < 0) return fallback;
  return Math.min(parsed, max);
}

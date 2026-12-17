import { HttpException } from '@putnami/runtime';

/** The RealWorld error body: each field names the messages it failed with. */
export type ErrorMap = Record<string, string[]>;

/**
 * A business error every domain throws: the API answers it as
 * `{ "errors": { <field>: [<message>] } }` with its status, and a page shows
 * its messages. It is an `HttpException`, so a route that does not map it still
 * answers its status.
 */
export class DomainError extends HttpException {
  constructor(
    readonly statusCode: number,
    readonly errors: ErrorMap,
  ) {
    super({ errors }, statusCode);
    this.name = 'DomainError';
  }

  /** Every message, prefixed by its field, as the frontend's error list shows them. */
  messages(): string[] {
    return Object.entries(this.errors).flatMap(([field, list]) => list.map((m) => `${field} ${m}`));
  }
}

export const isDomainError = (error: unknown): error is DomainError => error instanceof DomainError;

export const invalid = (errors: ErrorMap) => new DomainError(422, errors);
export const notFound = (what: string) => new DomainError(404, { [what]: ['not found'] });
export const forbidden = (what: string) => new DomainError(403, { [what]: ['forbidden'] });
export const conflict = (errors: ErrorMap) => new DomainError(409, errors);
export const unauthorized = (errors: ErrorMap) => new DomainError(401, errors);

/** The 401 of a route that needs a signed-in user and got no token. */
export const tokenMissing = () => unauthorized({ token: ['is missing'] });

/** Normalizes a pagination parameter: a non-negative integer, else the default. */
export function pageParam(value: unknown, fallback: number, max = 100): number {
  const n = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(Math.floor(n), max);
}

/** The ISO 8601 form of a timestamp the driver returns as a Date or a string. */
export const iso = (value: unknown): string => new Date(value as string).toISOString();

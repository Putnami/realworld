import type { FieldErrors } from '../lib/types';

/** A RealWorld error: its status and its field errors, answered as `{ "errors": {...} }`. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly errors: FieldErrors,
  ) {
    super(`${status} ${JSON.stringify(errors)}`);
    this.name = 'ApiError';
  }
}

export const unauthorized = () => new ApiError(401, { token: ['is missing'] });
export const notFound = (what: string) => new ApiError(404, { [what]: ['not found'] });
export const forbidden = (what: string) => new ApiError(403, { [what]: ['forbidden'] });
export const invalid = (errors: FieldErrors) => new ApiError(422, errors);

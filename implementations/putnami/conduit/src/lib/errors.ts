/** RealWorld error bodies: `{ "errors": { "<field>": ["<message>"] } }`. */
export type ErrorBody = { errors: Record<string, string[]> };

/** A domain failure the API answers with its status and the RealWorld error body, and a page shows. */
export class DomainError extends Error {
  constructor(
    readonly status: number,
    readonly field: string,
    readonly detail: string,
  ) {
    super(`${field} ${detail}`);
  }

  get body(): ErrorBody {
    return { errors: { [this.field]: [this.detail] } };
  }
}

export const notFound = (field: string) => new DomainError(404, field, 'not found');
export const forbidden = (field: string) => new DomainError(403, field, 'forbidden');
export const blank = (field: string) => new DomainError(422, field, "can't be blank");
export const invalid = (field: string) => new DomainError(422, field, 'is invalid');
export const taken = (field: string) => new DomainError(409, field, 'has already been taken');

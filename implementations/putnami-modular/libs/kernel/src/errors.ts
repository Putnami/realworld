/**
 * Domain errors shared by every domain project. They carry the RealWorld error
 * body (`{ errors: { <field>: [<message>] } }`) and the HTTP status that the
 * application maps them to, so a domain never depends on the HTTP layer.
 */
export class DomainError extends Error {
  constructor(
    readonly status: number,
    readonly errors: Record<string, string[]>,
  ) {
    super(
      Object.entries(errors)
        .map(([field, messages]) => `${field} ${messages.join(', ')}`)
        .join('; '),
    );
    this.name = 'DomainError';
  }

  static field(status: number, field: string, message: string): DomainError {
    return new DomainError(status, { [field]: [message] });
  }
}

/** 422: an input that breaks a rule. */
export const invalid = (field: string, message: string) => DomainError.field(422, field, message);
/** 404: the entity does not exist. */
export const notFound = (entity: string) => DomainError.field(404, entity, 'not found');
/** 403: the caller may not act on the entity. */
export const forbidden = (entity: string) => DomainError.field(403, entity, 'forbidden');
/** 409: a unique value already taken. */
export const taken = (field: string) => DomainError.field(409, field, 'has already been taken');
/** 401: credentials that do not match. */
export const unauthorized = (field: string, message: string) => DomainError.field(401, field, message);

export const isBlank = (value: string | null | undefined) =>
  value === undefined || value === null || value.trim() === '';

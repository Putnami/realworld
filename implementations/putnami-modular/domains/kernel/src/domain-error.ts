/**
 * The failure of a business rule, independent of any transport. The application
 * maps each kind to an HTTP status and renders `field: [message]` in the
 * RealWorld error body; pages render the same messages in their forms.
 */
export type DomainErrorKind = 'validation' | 'unauthorized' | 'forbidden' | 'not-found' | 'conflict';

export class DomainError extends Error {
  constructor(
    readonly kind: DomainErrorKind,
    readonly field: string,
    readonly detail: string,
  ) {
    super(`${field} ${detail}`);
    this.name = 'DomainError';
  }

  static blank(field: string): DomainError {
    return new DomainError('validation', field, "can't be blank");
  }

  static invalid(field: string, detail = 'is invalid'): DomainError {
    return new DomainError('validation', field, detail);
  }

  static notFound(field: string): DomainError {
    return new DomainError('not-found', field, 'not found');
  }

  static forbidden(field: string): DomainError {
    return new DomainError('forbidden', field, 'forbidden');
  }

  static taken(field: string): DomainError {
    return new DomainError('conflict', field, 'has already been taken');
  }
}

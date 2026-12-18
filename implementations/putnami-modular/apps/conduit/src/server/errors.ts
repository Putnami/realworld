import { BadRequestException, json } from '@putnami/application';
import { DomainError, type DomainErrorKind } from 'kernel';

const STATUS: Record<DomainErrorKind, number> = {
  validation: 422,
  unauthorized: 401,
  forbidden: 403,
  'not-found': 404,
  conflict: 409,
};

/** Renders business-rule failures in the RealWorld error body: `{"errors": {"<field>": ["<message>"]}}`. */
export function onError(error: unknown) {
  if (error instanceof DomainError) {
    return json({ errors: { [error.field]: [error.detail] } }, { status: STATUS[error.kind] });
  }
  if (error instanceof BadRequestException) {
    return json({ errors: { body: [error.message] } }, { status: 422 });
  }
  return undefined;
}

export function statusOf(error: DomainError): number {
  return STATUS[error.kind];
}

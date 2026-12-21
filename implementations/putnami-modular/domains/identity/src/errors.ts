import { HttpException } from '@putnami/runtime';

/** A RealWorld error: `{"errors": {"<field>": ["<message>"]}}` with its HTTP status. */
export function conduitError(status: number, field: string, message: string): HttpException {
  return new HttpException({ errors: { [field]: [message] } }, status);
}

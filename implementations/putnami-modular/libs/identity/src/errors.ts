import { HttpException } from '@putnami/application';

/** A RealWorld error: `{"errors": {"<field>": ["<message>"]}}` with its status. */
export const domainError = (status: number, field: string, message: string): HttpException =>
  new HttpException({ errors: { [field]: [message] } }, status);

/** The field errors of a RealWorld error, or undefined for any other error. */
export const fieldErrors = (error: unknown): Record<string, string[]> | undefined => {
  if (!(error instanceof HttpException)) return undefined;
  const body = error.getResponse() as { errors?: unknown };
  return body &&
    typeof body === 'object' &&
    body.errors &&
    typeof body.errors === 'object' &&
    !Array.isArray(body.errors)
    ? (body.errors as Record<string, string[]>)
    : undefined;
};

import { HttpException } from '@putnami/runtime';

/** The RealWorld error body: `{"errors": {"<field>": ["<message>"]}}`. */
export type ErrorBody = { errors: Record<string, string[]> };

/**
 * A domain refusal with its HTTP status and the RealWorld error body. The API
 * answers it as is; the pages read `errorMessages()` to show it in a form.
 */
export function conduitError(status: number, field: string, message: string): HttpException {
  return new HttpException({ errors: { [field]: [message] } } satisfies ErrorBody, status);
}

/** The messages of a domain refusal, `"<field> <message>"`, or undefined for any other error. */
export function errorMessages(error: unknown): string[] | undefined {
  if (!(error instanceof HttpException)) return undefined;
  const body = error.getResponse() as Partial<ErrorBody>;
  if (!body || typeof body !== 'object' || !body.errors) return undefined;
  return Object.entries(body.errors).flatMap(([field, messages]) => messages.map((m) => `${field} ${m}`));
}

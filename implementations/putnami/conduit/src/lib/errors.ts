import { HttpException, json, UnauthorizedException } from '@putnami/application';

/** The RealWorld error body: `{ errors: { <field>: [<message>] } }`. */
export type ErrorBody = { errors: Record<string, string[]> };

/** A domain error with the RealWorld body and its status: 422 for validation, 401, 403, 404, 409. */
export class AppError extends HttpException {
  constructor(
    status: number,
    readonly errors: Record<string, string[]>,
  ) {
    super(
      Object.entries(errors)
        .map(([field, messages]) => `${field} ${messages.join(', ')}`)
        .join('; '),
      status,
    );
  }

  get body(): ErrorBody {
    return { errors: this.errors };
  }
}

export const invalidField = (field: string, message: string) => new AppError(422, { [field]: [message] });
export const notFound = (what: string) => new AppError(404, { [what]: ['not found'] });
export const forbidden = (what: string) => new AppError(403, { [what]: ['forbidden'] });
export const taken = (field: string) => new AppError(409, { [field]: ['has already been taken'] });
export const invalidCredentials = () => new AppError(401, { credentials: ['invalid'] });

/** Answers an `AppError` or a refused authentication with the RealWorld body; others keep the framework's answer. */
export function errorResponse(error: unknown) {
  if (error instanceof AppError) return json(error.body, { status: error.getStatus() });
  if (error instanceof UnauthorizedException) return json({ errors: { token: ['is missing'] } }, { status: 401 });
  return undefined;
}

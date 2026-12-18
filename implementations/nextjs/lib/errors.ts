export type ErrorBody = Record<string, string[]>;

/** A domain error carrying an HTTP status and a RealWorld `errors` body. */
export class AppError extends Error {
  constructor(
    public status: number,
    public errors: ErrorBody,
  ) {
    super(Object.entries(errors).map(([k, v]) => `${k} ${v.join(", ")}`).join("; "));
  }
}

export const unauthorized = (msg = "is missing") => new AppError(401, { token: [msg] });
export const notFound = (resource: string) => new AppError(404, { [resource]: ["not found"] });
export const forbidden = (resource: string) => new AppError(403, { [resource]: ["forbidden"] });
export const unprocessable = (errors: ErrorBody) => new AppError(422, errors);
export const conflict = (errors: ErrorBody) => new AppError(409, errors);

/** Turns an error into a list of human-readable messages for forms. */
export function errorMessages(err: unknown): string[] {
  if (err instanceof AppError) {
    return Object.entries(err.errors).flatMap(([field, msgs]) => msgs.map((m) => `${field} ${m}`));
  }
  throw err;
}

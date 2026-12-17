export type ErrorBody = { errors: Record<string, string[]> };

/** An error that maps to a RealWorld error response: `{"errors": {"<key>": ["<message>"]}}`. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly errors: Record<string, string[]>,
  ) {
    super(Object.entries(errors).map(([k, v]) => `${k} ${v.join(", ")}`).join("; "));
  }

  get body(): ErrorBody {
    return { errors: this.errors };
  }
}

export const validationError = (errors: Record<string, string[]>) => new ApiError(422, errors);
export const notFound = (resource: string) => new ApiError(404, { [resource]: ["not found"] });
export const forbidden = (resource: string) => new ApiError(403, { [resource]: ["forbidden"] });
export const conflict = (field: string) => new ApiError(409, { [field]: ["has already been taken"] });
export const unauthorized = (key = "token", message = "is missing") => new ApiError(401, { [key]: [message] });

/** Flattens an error body into readable lines, e.g. `email is invalid`. */
export function errorMessages(errors: Record<string, string[]>): string[] {
  return Object.entries(errors).flatMap(([key, messages]) => messages.map((m) => `${key} ${m}`));
}

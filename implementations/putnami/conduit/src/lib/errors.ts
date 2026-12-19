/**
 * A domain error the API answers as `{"errors": {"<field>": ["<message>"]}}`.
 * Services throw it; the global `onError` of `http()` turns it into the response.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly field: string,
    readonly detail: string,
  ) {
    super(`${field} ${detail}`);
  }

  get errors(): Record<string, string[]> {
    return { [this.field]: [this.detail] };
  }
}

export const blank = (field: string) => new AppError(422, field, "can't be blank");
export const invalid = (field: string) => new AppError(422, field, 'is invalid');
export const taken = (field: string) => new AppError(409, field, 'has already been taken');
export const notFound = (field: string) => new AppError(404, field, 'not found');
export const forbidden = (field: string) => new AppError(403, field, 'forbidden');
export const unauthorized = () => new AppError(401, 'token', 'is missing');

/** Turns the errors of a failed form submission into the lines of `.error-messages`. */
export function errorLines(error: unknown): string[] {
  if (error instanceof AppError) {
    return Object.entries(error.errors).flatMap(([field, messages]) => messages.map((m) => `${field} ${m}`));
  }
  throw error;
}

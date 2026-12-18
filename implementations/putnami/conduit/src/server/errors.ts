/** An API error in the RealWorld shape: `{ "errors": { "<field>": ["<message>"] } }`. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly errors: Record<string, string[]>,
  ) {
    super(
      Object.entries(errors)
        .map(([field, messages]) => `${field} ${messages.join(', ')}`)
        .join('; '),
    );
  }

  static of(status: number, field: string, message: string): ApiError {
    return new ApiError(status, { [field]: [message] });
  }

  /** The messages as the frontend lists them: `email is invalid`. */
  messages(): string[] {
    return Object.entries(this.errors).flatMap(([field, messages]) => messages.map((m) => `${field} ${m}`));
  }
}

export const notFound = (what: string) => ApiError.of(404, what, 'not found');
export const forbidden = (what: string) => ApiError.of(403, what, 'forbidden');
export const tokenMissing = () => ApiError.of(401, 'token', 'is missing');

/** Collects validation errors field by field, then throws them as one 422. */
export class Validation {
  private readonly errors: Record<string, string[]> = {};

  add(field: string, message: string): void {
    const messages = this.errors[field] ?? [];
    messages.push(message);
    this.errors[field] = messages;
  }

  has(field: string): boolean {
    return field in this.errors;
  }

  throwIfAny(status = 422): void {
    if (Object.keys(this.errors).length > 0) throw new ApiError(status, this.errors);
  }
}

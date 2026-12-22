/** A failure the API answers as `{"errors": {"<field>": ["<message>"]}}` with its status. */
export class ConduitError extends Error {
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
}

export const notFound = (what: string) => new ConduitError(404, { [what]: ['not found'] });
export const forbidden = (what: string) => new ConduitError(403, { [what]: ['forbidden'] });
export const unprocessable = (field: string, message: string) => new ConduitError(422, { [field]: [message] });
export const conflict = (field: string) => new ConduitError(409, { [field]: ['has already been taken'] });
export const unauthorized = () => new ConduitError(401, { token: ['is missing'] });

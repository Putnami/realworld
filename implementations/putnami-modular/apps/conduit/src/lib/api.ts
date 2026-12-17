import { endpoint, type HttpMiddleware, json } from '@putnami/application';
import { isDomainError } from 'kernel';

/** Answers a domain error as the RealWorld error body, with its status. */
const realWorldErrors: HttpMiddleware = async (_ctx, next) => {
  try {
    return await next();
  } catch (error) {
    if (isDomainError(error)) return json({ errors: error.errors }, { status: error.statusCode });
    throw error;
  }
};

/** The preset of every API route: RealWorld errors. A route injects `Viewer` with its services, since `.inject()` replaces the deps a preset injected. */
export const apiEndpoint = () => endpoint().use(realWorldErrors);

/** The JSON body of a request, `{}` when it is missing or malformed: the services validate the fields. */
export async function jsonBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = (await req.json()) as unknown;
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The object under `key` of a body such as `{ "user": { ... } }`. */
export function wrapped(body: Record<string, unknown>, key: string): Record<string, unknown> {
  const value = body[key];
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

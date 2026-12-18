import { HttpResponse, redirect } from '@putnami/application';
import { viewerIdOf } from './auth';
import { ApiError } from './errors';
import { findUserById } from './users';

type Ctx = { user?: { sub?: string } | undefined; req: Request };

/** The signed-in user of a page request, or undefined. */
export async function currentUser(ctx: Ctx) {
  const id = viewerIdOf(ctx);
  return id === undefined ? undefined : findUserById(id);
}

/** The signed-in user's id, or a redirect to the login page. */
export function requireViewer(ctx: Ctx): number {
  const id = viewerIdOf(ctx);
  if (id === undefined) throw redirect('/login', 303);
  return id;
}

/** The fields of a posted form, as strings. */
export async function formFields(ctx: { body: () => Promise<unknown> }): Promise<Record<string, string>> {
  const body = (await ctx.body()) as Record<string, unknown> | undefined;
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(body ?? {})) {
    fields[key] = Array.isArray(value) ? String(value[value.length - 1] ?? '') : String(value ?? '');
  }
  return fields;
}

/** A same-site path to go back to after an action, or the fallback. */
export const safeRedirect = (target: string | undefined, fallback: string) =>
  target?.startsWith('/') && !target.startsWith('//') ? target : fallback;

/** The messages of a failed service call, for `.error-messages`. */
export function messagesOf(error: unknown): string[] {
  if (error instanceof ApiError) return error.messages();
  throw error;
}

/**
 * A 303 to `location` that also sets or clears a cookie. Thrown, as `redirect()` throws:
 * an action that returns a web `Response` answers it serialized as JSON (`{}`).
 */
export function redirectWithCookie(location: string, cookie: string): never {
  throw new HttpResponse(undefined, { status: 303, headers: { Location: location, 'Set-Cookie': cookie } });
}

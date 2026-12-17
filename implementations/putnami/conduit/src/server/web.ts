import { HttpResponse } from '@putnami/application';
import { currentUserId, SESSION_COOKIE } from './auth';
import * as conduit from './conduit';
import { ApiError } from './errors';

/** A request context as the loaders and actions receive it. */
export interface WebCtx {
  req: Request;
  user?: Record<string, unknown>;
  params: Record<string, string>;
  // biome-ignore lint/suspicious/noExplicitAny: the parsed form of an action
  body: () => Promise<any>;
}

const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

/** A 303 redirect, optionally setting or clearing the session cookie. */
export function seeOther(location: string, session?: { token: string | null }): HttpResponse {
  const response = HttpResponse.redirect(location, 303);
  if (session) {
    const value = session.token ? encodeURIComponent(session.token) : '';
    const maxAge = session.token ? SESSION_MAX_AGE : 0;
    response.pushHeader('Set-Cookie', `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`);
  }
  return response;
}

/** The signed-in user of a page request, or undefined. */
export async function viewer(ctx: { user?: Record<string, unknown> }) {
  const id = currentUserId(ctx);
  return id ? conduit.currentUser(id) : undefined;
}

/** The parsed form fields of an action, as strings. */
export async function formFields(ctx: WebCtx): Promise<Record<string, string>> {
  let body: unknown;
  try {
    body = await ctx.body();
  } catch {
    body = undefined;
  }
  const fields: Record<string, string> = {};
  if (body && typeof body === 'object') {
    for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
      if (typeof value === 'string') fields[key] = value;
      else if (Array.isArray(value) && typeof value[0] === 'string') fields[key] = value[0];
    }
  }
  return fields;
}

/** A local path to go back to after a form post: never another origin. */
export function safeReturn(path: string | undefined, fallback: string): string {
  return path && path.startsWith('/') && !path.startsWith('//') ? path : fallback;
}

/** The 1-based page number of `?page=N`. */
export function pageNumber(req: Request): number {
  const value = Number(new URL(req.url).searchParams.get('page'));
  return Number.isInteger(value) && value > 1 ? value : 1;
}

export const PAGE_SIZE = 10;

/** Runs a service call and turns its field errors into data the page renders. */
export async function attempt<T>(run: () => Promise<T>): Promise<{ value?: T; errors?: Record<string, string[]> }> {
  try {
    return { value: await run() };
  } catch (error) {
    if (error instanceof ApiError) return { errors: error.errors };
    throw error;
  }
}

import { NotFoundException, redirect } from '@putnami/application';
import { invalid } from '@putnami/web';
import { DomainError } from 'kernel';

/** The failure an action hands its page: the RealWorld errors and the fields to show again. */
export interface FormFailure {
  errors: Record<string, string[]>;
  values?: Record<string, string>;
}

/** Turns a domain error into the page's failure (422), and re-throws anything else. */
export function failed(error: unknown, values?: Record<string, string>) {
  if (error instanceof DomainError)
    return invalid<FormFailure>(values ? { errors: error.errors, values } : { errors: error.errors });
  throw error;
}

/** Where to go back after an action of a list page: the page the form was on. */
export function backTo(req: Request, fallback = '/'): string {
  const referer = req.headers.get('referer');
  if (!referer) return fallback;
  try {
    const url = new URL(referer);
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}

export const toLogin = () => redirect('/login', 303);

/** Runs a page loader's read: a domain "not found" becomes the not-found page. */
export async function orNotFound<T>(read: Promise<T>): Promise<T> {
  try {
    return await read;
  } catch (error) {
    if (error instanceof DomainError && error.status === 404) throw new NotFoundException(error.message);
    throw error;
  }
}

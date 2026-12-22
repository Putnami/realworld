import { HttpResponse } from '@putnami/application';
import { invalid } from '@putnami/web';
import { ConduitError } from '../domain/errors';
import { SESSION_COOKIE } from './jwt';

const WEEK = 7 * 24 * 3600;

/** A 303 redirect that sets the session cookie to this token, or clears it when null. */
export function redirectWithSession(location: string, token: string | null) {
  const cookie =
    token === null
      ? `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
      : `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${WEEK}`;
  return HttpResponse.redirect(location, 303).pushHeader('Set-Cookie', cookie);
}

export interface FormFailure {
  errors: Record<string, string[]>;
  values?: Record<string, string>;
}

/** Runs a form's work; a domain failure renders the form again with its errors (422). */
export async function formAction<T>(values: Record<string, string>, work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof ConduitError) return invalid<FormFailure>({ errors: error.errors, values });
    throw error;
  }
}

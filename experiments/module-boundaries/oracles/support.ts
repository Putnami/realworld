import { type APIRequestContext, expect } from '@playwright/test';
import { API_BASE } from '../../../specs/e2e/helpers/config';

let count = 0;

/** A user no other test registers. */
export function person(prefix: string) {
  const username = `${prefix}${Date.now().toString(36)}${process.pid.toString(36)}${count++}`;
  return { username, email: `${username}@example.com`, password: 'password123' };
}

/** Calls the API as a user, and answers its JSON; fails the test on a refusal. */
export async function call(
  request: APIRequestContext,
  method: string,
  path: string,
  token: string,
  data?: unknown,
  // biome-ignore lint/suspicious/noExplicitAny: the shape depends on the endpoint
): Promise<any> {
  const response = await request.fetch(`${API_BASE}${path}`, {
    method,
    headers: { Authorization: `Token ${token}` },
    data,
  });
  expect(response.ok(), `${method} ${path} answered ${response.status()}`).toBe(true);
  return response.status() === 204 ? null : response.json();
}

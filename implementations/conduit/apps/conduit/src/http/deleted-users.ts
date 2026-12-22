import type { HttpMiddleware } from '@putnami/application';
import { resolve } from '@putnami/runtime/inject';
import { UserService } from '../identity';
import { viewerId } from './request';

/**
 * Signs out the requests whose token outlived its account. It is a middleware rather than a strategy of
 * `authenticate()`, which would take a failure of the database for a missing token.
 */
export const signOutDeletedUsers: HttpMiddleware = async (ctx, next) => {
  const id = viewerId(ctx);
  if (id !== undefined && !(await resolve(UserService).exists(id))) ctx.user = undefined;
  return next();
};

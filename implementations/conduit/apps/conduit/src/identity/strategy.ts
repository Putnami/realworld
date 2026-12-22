import type { AuthStrategy } from '@putnami/application';
import { resolve } from '@putnami/runtime/inject';
import { UserService } from './user.service';

/** Narrows a strategy to the users who still exist: a token outlives the account it was issued to. */
export function existingUser(strategy: AuthStrategy): AuthStrategy {
  return async (ctx) => {
    const principal = await strategy(ctx);
    if (typeof principal?.sub !== 'string') return undefined;
    return (await resolve(UserService).exists(principal.sub)) ? principal : undefined;
  };
}

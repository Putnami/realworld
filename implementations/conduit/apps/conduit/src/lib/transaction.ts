import { runInTransaction } from '@putnami/database';
import { runInContext, tryContext } from '@putnami/runtime';

/** Commits all the writes of `fn`, or none; also outside a request, where there is no context to carry them. */
export async function atomically<T>(fn: () => Promise<T>): Promise<T> {
  return tryContext() ? runInTransaction(fn) : runInContext({}, () => runInTransaction(fn));
}

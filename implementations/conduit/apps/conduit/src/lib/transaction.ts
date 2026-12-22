import { runInTransaction } from '@putnami/database';
import { runInContext, tryContext } from '@putnami/runtime';

/** Runs the writes of `fn` in one transaction, also outside a request, such as in the seed. */
export async function inTransaction<T>(fn: () => Promise<T>): Promise<T> {
  // The framework keeps the transaction in the context of the request.
  return tryContext() ? runInTransaction(fn) : runInContext({}, () => runInTransaction(fn));
}

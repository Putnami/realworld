import { runInTransaction } from '@putnami/database';
import { runInContext, tryContext } from '@putnami/runtime';

/**
 * Runs the writes of `fn` in one transaction, which joins the one already open if any. Outside a request,
 * such as in a plugin's `start` or a test, it opens the async context a transaction lives in.
 */
export async function atomically<T>(fn: () => Promise<T>): Promise<T> {
  return tryContext() ? runInTransaction(fn) : runInContext({}, () => runInTransaction(fn));
}

import { NotFoundException } from '@putnami/application';
import { DomainError } from 'kernel';

/** In a page loader: a domain "not found" renders the not-found page with a 404. */
export async function notFoundOn<T>(promise: Promise<T>): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof DomainError && error.kind === 'not-found') throw new NotFoundException(error.message);
    throw error;
  }
}

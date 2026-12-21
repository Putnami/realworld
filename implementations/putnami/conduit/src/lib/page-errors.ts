import { NotFoundException } from '@putnami/application';
import { DomainError } from './errors';

/** Runs a page's read and answers a missing row with the not-found page. */
export async function orNotFound<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read();
  } catch (error) {
    if (error instanceof DomainError && error.status === 404) throw new NotFoundException(error.message);
    throw error;
  }
}

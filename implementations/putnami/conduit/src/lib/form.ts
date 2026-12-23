import { invalid } from '@putnami/web';
import { AppError, type ErrorBody } from './errors';

/** Runs an action's work; a domain error renders the form again with its `.error-messages`, status 422. */
export async function formAction<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof AppError && error.getStatus() !== 404) {
      return invalid<ErrorBody & Record<string, unknown>>({ errors: error.errors }, { status: 422 });
    }
    throw error;
  }
}

/** The fields of a form post, strings only. */
export async function formFields(body: Promise<unknown> | unknown): Promise<Record<string, string>> {
  const value = (await body) as Record<string, unknown> | null | undefined;
  const fields: Record<string, string> = {};
  for (const [key, field] of Object.entries(value ?? {})) {
    if (typeof field === 'string') fields[key] = field;
    else if (Array.isArray(field)) fields[key] = field.filter((v) => typeof v === 'string').join(',');
  }
  return fields;
}

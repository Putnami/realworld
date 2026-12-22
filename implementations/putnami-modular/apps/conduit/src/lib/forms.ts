import { invalid } from '@putnami/web';
import { fieldErrors } from 'identity';

export interface FormFailure {
  errors: string[];
  values?: Record<string, string>;
}

/** Runs a domain call; a RealWorld error becomes the form's error list (422), anything else is rethrown. */
export const formErrors = (error: unknown, values?: Record<string, string>) => {
  const errors = fieldErrors(error);
  if (!errors) throw error;
  const messages = Object.entries(errors).flatMap(([field, list]) => list.map((message) => `${field} ${message}`));
  return invalid<FormFailure>({ errors: messages, values });
};

/** The text of a form field. */
export const field = (form: Record<string, unknown>, name: string): string => {
  const value = form[name];
  return typeof value === 'string' ? value : '';
};

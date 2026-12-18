import { useActionData } from '@putnami/web';
import type { ErrorMap } from '../lib/types';

export interface FormFailure {
  errors: ErrorMap;
  values: Record<string, string>;
}

/** The last failed submission of the page's form, if any. */
export function useFormFailure(): FormFailure | undefined {
  const result = useActionData<unknown, FormFailure>();
  return result && !result.ok ? result : undefined;
}

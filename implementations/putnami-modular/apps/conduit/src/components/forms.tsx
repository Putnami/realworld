import { CsrfInput } from '@putnami/web';
import type { ReactNode } from 'react';

/** The RealWorld error list. */
export function ErrorMessages({ errors }: { errors: string[] | undefined }) {
  if (!errors || errors.length === 0) return null;
  return (
    <ul className='error-messages'>
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

/**
 * A plain form that posts to a page's action, CSRF token included. The browser
 * submits it and follows the redirect, with or without JavaScript.
 */
export function PostForm({
  action,
  intent,
  fields,
  className,
  children,
}: {
  action?: string;
  intent?: string;
  fields?: Record<string, string>;
  className?: string;
  children: ReactNode;
}) {
  return (
    <form method='post' action={action} className={className} style={{ display: 'inline' }}>
      <CsrfInput />
      {intent ? <input type='hidden' name='intent' value={intent} /> : null}
      {Object.entries(fields ?? {}).map(([name, value]) => (
        <input key={name} type='hidden' name={name} value={value} />
      ))}
      {children}
    </form>
  );
}

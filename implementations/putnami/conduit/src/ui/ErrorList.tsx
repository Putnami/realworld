import { type ErrorMap, errorLines } from '../lib/types';

export function ErrorList({ errors }: { errors?: ErrorMap }) {
  const lines = errorLines(errors);
  if (lines.length === 0) return null;
  return (
    <ul className='error-messages'>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

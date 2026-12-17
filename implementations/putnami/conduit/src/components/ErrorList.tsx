import { errorLines, type FieldErrors } from '../lib/types';

export function ErrorList({ errors }: { errors?: FieldErrors }) {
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

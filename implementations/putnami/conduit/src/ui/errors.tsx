/** The `ul.error-messages` list of a form, from RealWorld errors (`{ field: [messages] }`). */
export function ErrorMessages({ errors }: { errors?: Record<string, string[]> | undefined }) {
  if (!errors) return null;
  const lines = Object.entries(errors).flatMap(([field, messages]) => messages.map((message) => `${field} ${message}`));
  if (lines.length === 0) return null;
  return (
    <ul className='error-messages'>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

export function ErrorMessages({ errors }: { errors?: Record<string, string[]> | undefined }) {
  if (!errors) return null;
  const messages = Object.entries(errors).flatMap(([field, list]) => list.map((m) => `${field} ${m}`));
  if (messages.length === 0) return null;
  return (
    <ul className='error-messages'>
      {messages.map((m) => (
        <li key={m}>{m}</li>
      ))}
    </ul>
  );
}

/** The `.error-messages` list of a form, one item per message. */
export function ErrorList({ errors }: { errors?: Record<string, string[]> | undefined }) {
  if (!errors) return null;
  const messages = Object.entries(errors).flatMap(([field, list]) => list.map((message) => `${field} ${message}`));
  if (messages.length === 0) return null;
  return (
    <ul className='error-messages'>
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}

/** The `.error-messages` list of a form: one item per field message, "email is invalid". */
export function ErrorList({ errors }: { errors?: Record<string, string[]> | undefined }) {
  if (!errors) return null;
  const items = Object.entries(errors).flatMap(([field, messages]) => messages.map((m) => `${field} ${m}`));
  if (items.length === 0) return null;
  return (
    <ul className='error-messages'>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

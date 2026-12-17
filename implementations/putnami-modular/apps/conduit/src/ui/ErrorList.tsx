/** The `.error-messages` list of a form, nothing when there is no error. */
export function ErrorList({ errors }: { errors: string[] | undefined }) {
  if (!errors || errors.length === 0) return null;
  return (
    <ul className='error-messages'>
      {errors.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  );
}

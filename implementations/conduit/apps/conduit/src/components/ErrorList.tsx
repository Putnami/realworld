export function ErrorList({ errors }: { errors?: readonly string[] | undefined }) {
  if (!errors || errors.length === 0) return null;
  return (
    <ul className='error-messages'>
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

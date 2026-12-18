import { notFound } from '@putnami/web';

export default notFound().render(function NotFoundPage() {
  return (
    <div className='container page'>
      <h1>Page not found</h1>
      <p>
        <a href='/'>Back to the global feed</a>
      </p>
    </div>
  );
});

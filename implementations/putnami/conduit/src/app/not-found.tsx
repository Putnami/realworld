import { Link, notFound } from '@putnami/web';

export default notFound().render(function NotFoundPage() {
  return (
    <div className='container page'>
      <h1>Page not found</h1>
      <p>
        <Link to='/'>Back to the home page</Link>
      </p>
    </div>
  );
});

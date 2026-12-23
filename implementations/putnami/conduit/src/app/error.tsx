import { error, isRouteErrorResponse, Link, useRouteError } from '@putnami/web';

export default error().render(function ErrorPage() {
  const err = useRouteError();
  const status = isRouteErrorResponse(err) ? err.status : 500;
  return (
    <div className='container page'>
      <h1>{status === 404 ? 'Not found' : 'Something went wrong'}</h1>
      <p>
        <Link to='/'>Back to the home page</Link>
      </p>
    </div>
  );
});

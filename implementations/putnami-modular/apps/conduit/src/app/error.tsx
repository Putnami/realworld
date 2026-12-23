import { error, isRouteErrorResponse, Link, useRouteError } from '@putnami/web';

export default error().render(function ErrorPage() {
  const err = useRouteError();
  const notFound = isRouteErrorResponse(err) && err.status === 404;
  return (
    <div className='container page'>
      <h1>{notFound ? 'Not found' : 'Something went wrong'}</h1>
      <p>
        <Link to='/'>Back to the global feed</Link>
      </p>
    </div>
  );
});

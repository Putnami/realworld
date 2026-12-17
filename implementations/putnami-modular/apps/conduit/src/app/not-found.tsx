import { notFound } from '@putnami/web';
import { Shell } from '../ui/Shell';

export default notFound().render(function NotFoundPage() {
  return (
    <Shell user={null} active='none'>
      <div className='container page'>
        <h1>Page not found</h1>
        <p>
          <a href='/'>Back to the home page</a>
        </p>
      </div>
    </Shell>
  );
});

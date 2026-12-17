import { error } from '@putnami/web';
import { Shell } from '../ui/Shell';

export default error().render(function ErrorPage() {
  return (
    <Shell user={null} active='none'>
      <div className='container page'>
        <h1>Something went wrong</h1>
        <p>Please try again later.</p>
      </div>
    </Shell>
  );
});

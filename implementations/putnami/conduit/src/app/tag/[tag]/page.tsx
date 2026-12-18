import { page, useLoaderData } from '@putnami/web';
import { Home, type HomeData } from '../../../ui/Home';

export default page().render(function TagPage() {
  return <Home {...useLoaderData<HomeData>()} />;
});

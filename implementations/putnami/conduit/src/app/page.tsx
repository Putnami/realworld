import { page, useLoaderData } from '@putnami/web';
import { Home, type HomeData } from '../ui/Home';

export default page().render(function HomePage() {
  return <Home {...useLoaderData<HomeData>()} />;
});

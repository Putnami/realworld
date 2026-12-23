import { page, useLoaderData } from '@putnami/web';
import { Home, type HomeData } from '../ui';

export default page().render(function HomePage() {
  return <Home data={useLoaderData<HomeData>()} />;
});

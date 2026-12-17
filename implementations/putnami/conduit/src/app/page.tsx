import { page, useLoaderData } from '@putnami/web';
import { Home, type HomeData } from '../components/Home';

export default page().render(function HomePage() {
  return <Home data={useLoaderData<HomeData>()} />;
});

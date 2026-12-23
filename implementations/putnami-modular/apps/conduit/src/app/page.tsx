import { page, useLoaderData } from '@putnami/web';
import { HomeView } from '../components/home';
import type { HomeData } from '../server/home';

export default page().render(function HomePage() {
  return <HomeView data={useLoaderData<HomeData>()} />;
});

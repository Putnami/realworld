import { page, useLoaderData } from '@putnami/web';
import type { HomeData } from '../articles/home.query';
import { HomeView } from '../ui/home';

export default page().render(function HomePage() {
  return <HomeView data={useLoaderData<HomeData>()} />;
});

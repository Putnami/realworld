import { page, useLoaderData } from '@putnami/web';
import { HomeView } from '../../../components/home';
import type { HomeData } from '../../../server/home';

export default page().render(function TagPage() {
  return <HomeView data={useLoaderData<HomeData>()} />;
});

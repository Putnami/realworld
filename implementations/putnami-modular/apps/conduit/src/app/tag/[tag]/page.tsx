import { page, useLoaderData } from '@putnami/web';
import { Home } from '../../../components/home';
import type { HomeData } from '../../../server/home';

export default page().render(function TagPage() {
  return <Home data={useLoaderData<HomeData>()} />;
});

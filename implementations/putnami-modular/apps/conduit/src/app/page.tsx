import { page, useLoaderData } from '@putnami/web';
import { HomeView } from '../components/HomeView';
import type { FeedData } from '../web/pages';

export default page().render(function HomePage() {
  return <HomeView data={useLoaderData<FeedData>()} />;
});

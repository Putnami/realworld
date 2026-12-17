import { page, useLoaderData } from '@putnami/web';
import type { FeedData } from '../../../lib/feed-loader';
import { Home } from '../../../ui/Home';

export default page().render(function TagPage() {
  return <Home data={useLoaderData<FeedData>()} />;
});

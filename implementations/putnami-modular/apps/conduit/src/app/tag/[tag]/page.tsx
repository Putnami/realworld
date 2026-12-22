import { page, useLoaderData } from '@putnami/web';
import { type HomeData, HomeView } from '../../../components/home';

export default page().render(function TagPage() {
  return <HomeView data={useLoaderData<HomeData>()} />;
});

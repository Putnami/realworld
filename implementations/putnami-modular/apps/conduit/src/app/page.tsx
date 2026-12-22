import { page, useLoaderData } from '@putnami/web';
import { type HomeData, HomeView } from '../components/home';

export default page().render(function HomePage() {
  return <HomeView data={useLoaderData<HomeData>()} />;
});

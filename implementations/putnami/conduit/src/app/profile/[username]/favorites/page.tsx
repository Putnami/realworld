import { page, useLoaderData } from '@putnami/web';
import { type ProfileData, ProfileView } from '../../../../lib/profile';

export default page().render(function FavoritesPage() {
  return <ProfileView data={useLoaderData<ProfileData>()} />;
});

import { page, useLoaderData } from '@putnami/web';
import { type ProfileData, ProfileView } from '../../../../ui/ProfileView';

export default page().render(function ProfileFavoritesPage() {
  return <ProfileView {...useLoaderData<ProfileData>()} />;
});

import { page, useLoaderData } from '@putnami/web';
import { type ProfileData, ProfileView } from '../../../ui/ProfileView';

export default page().render(function ProfileArticlesPage() {
  return <ProfileView {...useLoaderData<ProfileData>()} />;
});

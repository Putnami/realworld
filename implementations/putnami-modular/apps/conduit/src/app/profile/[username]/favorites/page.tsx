import { page, useLoaderData } from '@putnami/web';
import { type ProfilePageData, ProfileView } from '../../../../components/ProfileView';

export default page().render(function ProfilePage() {
  return <ProfileView data={useLoaderData<ProfilePageData>()} />;
});

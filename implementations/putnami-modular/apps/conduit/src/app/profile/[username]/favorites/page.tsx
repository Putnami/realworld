import { page, useLoaderData } from '@putnami/web';
import { ProfileView } from '../../../../components/ProfileView';
import type { ProfilePageData } from '../../../../web/profile';

export default page().render(function ProfilePage() {
  return <ProfileView data={useLoaderData<ProfilePageData>()} />;
});

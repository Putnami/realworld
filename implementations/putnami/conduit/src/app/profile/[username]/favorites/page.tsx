import { page, useLoaderData } from '@putnami/web';
import type { ProfileData } from '../../../../users/profile.query';
import { ProfileView } from '../../../../ui/profile';

export default page().render(function ProfilePage() {
  return <ProfileView data={useLoaderData<ProfileData>()} />;
});

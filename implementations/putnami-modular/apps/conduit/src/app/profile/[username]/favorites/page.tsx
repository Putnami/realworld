import { page, useLoaderData } from '@putnami/web';
import { ProfileView } from '../../../../components/profile';
import type { ProfileData } from '../../../../server/profile';

export default page().render(function ProfilePage() {
  return <ProfileView data={useLoaderData<ProfileData>()} />;
});

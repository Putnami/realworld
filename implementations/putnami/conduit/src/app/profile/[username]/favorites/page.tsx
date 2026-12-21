import { page, Title, useLoaderData } from '@putnami/web';
import { type ProfileData, ProfileView } from '../../../../ui/profile';

export default page().render(function ProfilePage() {
  const data = useLoaderData<ProfileData>();
  return (
    <>
      <Title>{`${data.profile.username} — Conduit`}</Title>
      <ProfileView data={data} />
    </>
  );
});

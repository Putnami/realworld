import { page, Title, useLoaderData } from '@putnami/web';
import { Profile, type ProfileData } from '../../../../components/Profile';

export default page().render(function ProfilePage() {
  const data = useLoaderData<ProfileData>();
  return (
    <>
      <Title>{`${data.profile.username} — Conduit`}</Title>
      <Profile data={data} />
    </>
  );
});

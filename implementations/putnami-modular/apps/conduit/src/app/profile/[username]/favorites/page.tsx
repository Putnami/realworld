import { page } from '@putnami/web';
import { ProfileView } from '../../../../ui/ProfileView';

export default page().render(function ProfilePage() {
  return <ProfileView />;
});

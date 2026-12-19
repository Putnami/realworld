import { page } from '@putnami/web';
import { AuthForm } from '../../ui/auth-form';

export default page().render(function LoginPage() {
  return <AuthForm mode='login' />;
});

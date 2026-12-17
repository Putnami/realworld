import { page } from '@putnami/web';
import { AuthForm } from '../../ui/AuthForm';

export default page().render(function RegisterPage() {
  return <AuthForm mode='register' />;
});

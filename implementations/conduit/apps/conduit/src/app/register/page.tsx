import { page } from '@putnami/web';
import { AuthForm } from '../../components/AuthForm';

export default page().render(function RegisterPage() {
  return <AuthForm mode='register' />;
});

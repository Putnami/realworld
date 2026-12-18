import { page, useActionData } from '@putnami/web';
import { type AuthFailure, AuthForm } from '../../lib/auth-form';

export default page().render(function LoginPage() {
  const result = useActionData<unknown, AuthFailure>();
  return <AuthForm mode='login' failure={result && !result.ok ? result : undefined} />;
});

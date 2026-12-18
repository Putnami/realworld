import { page, useActionData } from '@putnami/web';
import { type AuthFailure, AuthForm } from '../../lib/auth-form';

export default page().render(function RegisterPage() {
  const result = useActionData<unknown, AuthFailure>();
  return <AuthForm mode='register' failure={result && !result.ok ? result : undefined} />;
});

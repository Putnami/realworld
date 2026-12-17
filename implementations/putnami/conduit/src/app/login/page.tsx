import { page, Title, useActionData } from '@putnami/web';
import { type AuthFailure, AuthForm } from '../../components/AuthForm';

export default page().render(function LoginPage() {
  const result = useActionData<unknown, AuthFailure>();
  return (
    <>
      <Title>Sign in — Conduit</Title>
      <AuthForm mode='login' failure={result && !result.ok ? result : undefined} />
    </>
  );
});

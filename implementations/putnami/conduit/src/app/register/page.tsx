import { page, Title, useActionData } from '@putnami/web';
import { type AuthFailure, AuthForm } from '../../components/AuthForm';

export default page().render(function RegisterPage() {
  const result = useActionData<unknown, AuthFailure>();
  return (
    <>
      <Title>Sign up — Conduit</Title>
      <AuthForm mode='register' failure={result && !result.ok ? result : undefined} />
    </>
  );
});

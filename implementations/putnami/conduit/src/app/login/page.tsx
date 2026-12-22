import { CsrfInput, Form, Link, page, Title, useActionData } from '@putnami/web';
import type { FormFailure } from '../../auth/session';
import { ErrorList } from '../../components/ErrorList';

export default page().render(function LoginPage() {
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <div className='auth-page'>
      <Title>Sign in — Conduit</Title>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Sign in</h1>
            <p className='text-xs-center'>
              <Link to='/register'>Need an account?</Link>
            </p>
            <ErrorList errors={failed?.errors} />
            <Form method='post'>
              <CsrfInput />
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='text'
                  name='email'
                  placeholder='Email'
                  defaultValue={failed?.values?.['email']}
                />
              </fieldset>
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='password'
                  name='password'
                  placeholder='Password'
                />
              </fieldset>
              <button type='submit' className='btn btn-lg btn-primary pull-xs-right'>
                Sign in
              </button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
});

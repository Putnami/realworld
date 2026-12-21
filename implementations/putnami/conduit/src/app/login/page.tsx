import { CsrfInput, Form, Link, page, Title, useActionData } from '@putnami/web';
import { ErrorMessages } from '../../ui/errors';
import type { AuthFailure } from './action';

export default page().render(function LoginPage() {
  const result = useActionData<unknown, AuthFailure>();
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
            <ErrorMessages errors={failed?.errors} />
            <Form method='post'>
              <CsrfInput />
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='email'
                  name='email'
                  placeholder='Email'
                  defaultValue={failed?.email}
                  required
                />
              </fieldset>
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='password'
                  name='password'
                  placeholder='Password'
                  required
                />
              </fieldset>
              <button className='btn btn-lg btn-primary pull-xs-right' type='submit'>
                Sign in
              </button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
});

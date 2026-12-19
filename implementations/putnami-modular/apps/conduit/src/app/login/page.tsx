import { CsrfInput, page, useActionData } from '@putnami/web';
import { ErrorMessages } from '../../components/forms';
import type { AuthFailure } from './action';

export default page().render(function LoginPage() {
  const result = useActionData<unknown, AuthFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <div className='auth-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Sign in</h1>
            <p className='text-xs-center'>
              <a href='/register'>Need an account?</a>
            </p>
            <ErrorMessages errors={failed?.errors} />
            <form method='post'>
              <CsrfInput />
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='text'
                  name='email'
                  placeholder='Email'
                  defaultValue={failed?.email}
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
            </form>
          </div>
        </div>
      </div>
    </div>
  );
});

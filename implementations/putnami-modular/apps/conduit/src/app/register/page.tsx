import { CsrfInput, page, useActionData } from '@putnami/web';
import { ErrorMessages } from '../../components/forms';
import type { AuthFailure } from '../login/action';

export default page().render(function RegisterPage() {
  const result = useActionData<unknown, AuthFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <div className='auth-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Sign up</h1>
            <p className='text-xs-center'>
              <a href='/login'>Have an account?</a>
            </p>
            <ErrorMessages errors={failed?.errors} />
            <form method='post'>
              <CsrfInput />
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='text'
                  name='username'
                  placeholder='Username'
                  defaultValue={failed?.username}
                />
              </fieldset>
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
                Sign up
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
});

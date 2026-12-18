import { CsrfInput } from '@putnami/web';
import { ErrorList } from './view';

export interface AuthFailure {
  errors: string[];
  username?: string;
  email?: string;
}

/** The sign-in and sign-up page: one form, with a username field when signing up. */
export function AuthForm({ mode, failure }: { mode: 'login' | 'register'; failure?: AuthFailure | undefined }) {
  const register = mode === 'register';
  return (
    <div className='auth-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>{register ? 'Sign up' : 'Sign in'}</h1>
            <p className='text-xs-center'>
              {register ? <a href='/login'>Have an account?</a> : <a href='/register'>Need an account?</a>}
            </p>
            <ErrorList errors={failure?.errors} />
            <form method='post'>
              <CsrfInput />
              {register ? (
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='text'
                    name='username'
                    placeholder='Username'
                    defaultValue={failure?.username}
                  />
                </fieldset>
              ) : null}
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='text'
                  name='email'
                  placeholder='Email'
                  defaultValue={failure?.email}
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
                {register ? 'Sign up' : 'Sign in'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

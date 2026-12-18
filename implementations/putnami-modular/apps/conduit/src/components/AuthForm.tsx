import { CsrfInput, useActionData } from '@putnami/web';
import type { FormFailure } from '../lib/types';
import { ErrorList } from './ErrorList';

/** The sign-in and sign-up page: a plain form posted to the page's action. */
export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const result = useActionData<unknown, FormFailure & { email?: string; username?: string }>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <div className='auth-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>{mode === 'login' ? 'Sign in' : 'Sign up'}</h1>
            <p className='text-xs-center'>
              {mode === 'login' ? <a href='/register'>Need an account?</a> : <a href='/login'>Have an account?</a>}
            </p>
            <ErrorList errors={failed?.errors} />
            <form method='post'>
              <CsrfInput />
              {mode === 'register' && (
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='text'
                    name='username'
                    placeholder='Username'
                    defaultValue={failed?.username}
                  />
                </fieldset>
              )}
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
              <button className='btn btn-lg btn-primary pull-xs-right' type='submit'>
                {mode === 'login' ? 'Sign in' : 'Sign up'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

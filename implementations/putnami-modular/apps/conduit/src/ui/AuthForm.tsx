import { CsrfInput, useActionData, useLoaderData } from '@putnami/web';
import type { AuthFailure } from '../lib/auth-pages';
import type { CurrentUser } from '../lib/view';
import { ErrorList } from './ErrorList';
import { Shell } from './Shell';

/** The sign-in and sign-up pages. */
export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const { user } = useLoaderData<{ user: CurrentUser | null }>();
  const result = useActionData<unknown, AuthFailure>();
  const failed = result && !result.ok ? result : undefined;
  const register = mode === 'register';
  return (
    <Shell user={user} active={mode}>
      <div className='auth-page'>
        <div className='container page'>
          <div className='row'>
            <div className='col-md-6 offset-md-3 col-xs-12'>
              <h1 className='text-xs-center'>{register ? 'Sign up' : 'Sign in'}</h1>
              <p className='text-xs-center'>
                {register ? <a href='/login'>Have an account?</a> : <a href='/register'>Need an account?</a>}
              </p>
              <ErrorList errors={failed?.errors} />
              <form method='post'>
                <CsrfInput />
                {register ? (
                  <fieldset className='form-group'>
                    <input
                      className='form-control form-control-lg'
                      type='text'
                      name='username'
                      placeholder='Username'
                      defaultValue={failed?.username}
                    />
                  </fieldset>
                ) : null}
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
                  {register ? 'Sign up' : 'Sign in'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

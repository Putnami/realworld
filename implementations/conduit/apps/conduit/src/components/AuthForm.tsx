import { CsrfInput, Form, Link, useActionData } from '@putnami/web';
import type { FormFailure } from '../lib/view';
import { ErrorList } from './ErrorList';

/** The sign-in and sign-up page: one form, the username field for sign-up only. */
export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  const values = failed?.values ?? {};
  const register = mode === 'register';
  return (
    <div className='auth-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>{register ? 'Sign up' : 'Sign in'}</h1>
            <p className='text-xs-center'>
              {register ? <Link to='/login'>Have an account?</Link> : <Link to='/register'>Need an account?</Link>}
            </p>
            <ErrorList errors={failed?.errors} />
            <Form method='post'>
              <CsrfInput />
              {register ? (
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='text'
                    name='username'
                    placeholder='Username'
                    defaultValue={values['username']}
                  />
                </fieldset>
              ) : null}
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='text'
                  name='email'
                  placeholder='Email'
                  defaultValue={values['email']}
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
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
}

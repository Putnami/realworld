import { CsrfInput, Form, useActionData } from '@putnami/web';
import { ErrorList } from './components';

export interface FormFailure {
  errors: string[];
  values: Record<string, string>;
}

/** The sign-in and sign-up pages. */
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
              {register ? <a href='/login'>Have an account?</a> : <a href='/register'>Need an account?</a>}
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
              <button className='btn btn-lg btn-primary pull-xs-right' type='submit'>
                {register ? 'Sign up' : 'Sign in'}
              </button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
}

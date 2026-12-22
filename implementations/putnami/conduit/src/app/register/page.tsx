import { CsrfInput, Form, Link, page, Title, useActionData } from '@putnami/web';
import type { FormFailure } from '../../auth/session';
import { ErrorList } from '../../components/ErrorList';

export default page().render(function RegisterPage() {
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <div className='auth-page'>
      <Title>Sign up — Conduit</Title>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Sign up</h1>
            <p className='text-xs-center'>
              <Link to='/login'>Have an account?</Link>
            </p>
            <ErrorList errors={failed?.errors} />
            <Form method='post'>
              <CsrfInput />
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='text'
                  name='username'
                  placeholder='Username'
                  defaultValue={failed?.values?.['username']}
                />
              </fieldset>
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
                Sign up
              </button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
});

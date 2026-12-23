import { CsrfInput, Form, Link, page, useActionData } from '@putnami/web';
import { ErrorMessages } from '../../components/errors';
import type { FormFailure } from '../../server/forms';

export default page().render(function RegisterPage() {
  const result = useActionData<unknown, FormFailure>();
  const failure = result && !result.ok ? result : undefined;
  return (
    <div className='auth-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Sign up</h1>
            <p className='text-xs-center'>
              <Link to='/login'>Have an account?</Link>
            </p>
            <ErrorMessages errors={failure?.errors} />
            <Form method='post'>
              <CsrfInput />
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='text'
                  name='username'
                  placeholder='Username'
                  defaultValue={failure?.values?.['username']}
                />
              </fieldset>
              <fieldset className='form-group'>
                <input
                  className='form-control form-control-lg'
                  type='email'
                  name='email'
                  placeholder='Email'
                  defaultValue={failure?.values?.['email']}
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
                Sign up
              </button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
});

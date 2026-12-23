import { CsrfInput, Form, Link, page, useActionData } from '@putnami/web';
import type { ErrorBody } from '../../lib';
import { ErrorList } from '../../ui';

export default page().render(function RegisterPage() {
  const result = useActionData<unknown, ErrorBody>();
  const errors = result && !result.ok ? result.errors : undefined;
  return (
    <div className='auth-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Sign up</h1>
            <p className='text-xs-center'>
              <Link to='/login'>Have an account?</Link>
            </p>
            <ErrorList errors={errors} />
            <Form method='post'>
              <CsrfInput />
              <fieldset className='form-group'>
                <input className='form-control form-control-lg' type='text' name='username' placeholder='Username' />
              </fieldset>
              <fieldset className='form-group'>
                <input className='form-control form-control-lg' type='text' name='email' placeholder='Email' />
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

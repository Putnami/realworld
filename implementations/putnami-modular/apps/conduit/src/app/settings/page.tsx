import { CsrfInput, page, useActionData, useLoaderData } from '@putnami/web';
import { ErrorList } from '../../components/ErrorList';
import type { FormFailure, ViewerView } from '../../lib/types';

export default page().render(function SettingsPage() {
  const { user } = useLoaderData<{ user: ViewerView }>();
  const result = useActionData<unknown, FormFailure>();
  return (
    <div className='settings-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Your Settings</h1>
            <ErrorList errors={result && !result.ok ? result.errors : undefined} />
            <form method='post'>
              <CsrfInput />
              <fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control'
                    type='text'
                    name='image'
                    placeholder='URL of profile picture'
                    defaultValue={user.image ?? ''}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='text'
                    name='username'
                    placeholder='Your Name'
                    defaultValue={user.username}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <textarea
                    className='form-control form-control-lg'
                    rows={8}
                    name='bio'
                    placeholder='Short bio about you'
                    defaultValue={user.bio ?? ''}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='text'
                    name='email'
                    placeholder='Email'
                    defaultValue={user.email}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='password'
                    name='password'
                    placeholder='New Password'
                  />
                </fieldset>
                <button className='btn btn-lg btn-primary pull-xs-right' type='submit'>
                  Update Settings
                </button>
              </fieldset>
            </form>
            <hr />
            <form method='post'>
              <CsrfInput />
              <input type='hidden' name='intent' value='logout' />
              <button type='submit' className='btn btn-outline-danger'>
                Or click here to logout.
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
});

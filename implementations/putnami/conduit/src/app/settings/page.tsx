import { CsrfInput, Form, page, useActionData, useLoaderData } from '@putnami/web';
import type { ErrorBody } from '../../lib';
import { ErrorList } from '../../ui';

interface SettingsData {
  username: string;
  email: string;
  bio: string;
  image: string;
}

export default page().render(function SettingsPage() {
  const user = useLoaderData<SettingsData>();
  const result = useActionData<unknown, ErrorBody>();
  const errors = result && !result.ok ? result.errors : undefined;
  return (
    <div className='settings-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Your Settings</h1>
            <ErrorList errors={errors} />
            <Form method='post'>
              <CsrfInput />
              <fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control'
                    type='text'
                    name='image'
                    placeholder='URL of profile picture'
                    defaultValue={user.image}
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
                    defaultValue={user.bio}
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
            </Form>
            <hr />
            <Form method='post'>
              <CsrfInput />
              <button className='btn btn-outline-danger' type='submit' name='intent' value='logout'>
                Or click here to logout.
              </button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
});

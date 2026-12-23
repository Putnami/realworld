import { CsrfInput, Form, page, useActionData, useLoaderData } from '@putnami/web';
import { ErrorMessages } from '../../components/errors';
import type { FormFailure } from '../../server/forms';

interface SettingsData {
  user: { username: string; email: string; bio: string; image: string };
}

export default page().render(function SettingsPage() {
  const { user } = useLoaderData<SettingsData>();
  const result = useActionData<unknown, FormFailure>();
  const failure = result && !result.ok ? result : undefined;
  const value = (field: keyof SettingsData['user']) => failure?.values?.[field] ?? user[field];
  return (
    <div className='settings-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Your Settings</h1>
            <ErrorMessages errors={failure?.errors} />
            <Form method='post'>
              <CsrfInput />
              <fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control'
                    type='text'
                    name='image'
                    placeholder='URL of profile picture'
                    defaultValue={value('image')}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='text'
                    name='username'
                    placeholder='Your Name'
                    defaultValue={value('username')}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <textarea
                    className='form-control form-control-lg'
                    rows={8}
                    name='bio'
                    placeholder='Short bio about you'
                    defaultValue={value('bio')}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='text'
                    name='email'
                    placeholder='Email'
                    defaultValue={value('email')}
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

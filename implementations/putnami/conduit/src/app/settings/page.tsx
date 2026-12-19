import { CsrfInput, Form, page, useActionData, useLoaderData } from '@putnami/web';
import type { FormFailure } from '../../ui/auth-form';
import { ErrorList } from '../../ui/components';

interface Settings {
  username: string;
  email: string;
  bio: string;
  image: string;
}

export default page().render(function SettingsPage() {
  const user = useLoaderData<Settings>();
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  const values = { ...user, ...failed?.values };
  return (
    <div className='settings-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Your Settings</h1>
            <ErrorList errors={failed?.errors} />
            <Form method='post'>
              <CsrfInput />
              <input type='hidden' name='intent' value='update' />
              <fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control'
                    type='text'
                    name='image'
                    placeholder='URL of profile picture'
                    defaultValue={values.image}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='text'
                    name='username'
                    placeholder='Your Name'
                    defaultValue={values.username}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <textarea
                    className='form-control form-control-lg'
                    rows={8}
                    name='bio'
                    placeholder='Short bio about you'
                    defaultValue={values.bio}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    className='form-control form-control-lg'
                    type='text'
                    name='email'
                    placeholder='Email'
                    defaultValue={values.email}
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
              <input type='hidden' name='intent' value='logout' />
              {/* biome-ignore lint/a11y/useButtonType: a default (submit) button without the attribute, since the suite clicks button[type="submit"] for the settings form */}
              <button className='btn btn-outline-danger'>Or click here to logout.</button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
});

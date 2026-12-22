import { CsrfInput, Form, page, Title, useActionData, useLoaderData } from '@putnami/web';
import type { FormFailure } from '../../auth/session';
import { ErrorList } from '../../components/ErrorList';

interface Settings {
  username: string;
  email: string;
  bio: string;
  image: string;
}

export default page().render(function SettingsPage() {
  const settings = useLoaderData<Settings>();
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  const value = (field: keyof Settings) => failed?.values?.[field] ?? settings[field];
  return (
    <div className='settings-page'>
      <Title>Settings — Conduit</Title>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Your Settings</h1>
            <ErrorList errors={failed?.errors} />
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
                <button type='submit' className='btn btn-lg btn-primary pull-xs-right'>
                  Update Settings
                </button>
              </fieldset>
            </Form>
            <hr />
            <Form method='post'>
              <CsrfInput />
              <button type='submit' name='intent' value='logout' className='btn btn-outline-danger'>
                Or click here to logout.
              </button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
});

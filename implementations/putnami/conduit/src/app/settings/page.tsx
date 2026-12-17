import { CsrfInput, page, Title, useActionData, useLoaderData } from '@putnami/web';
import { ErrorList } from '../../components/ErrorList';
import type { SettingsFailure } from './action';

interface SettingsData {
  username: string;
  email: string;
  bio: string;
  image: string;
}

export default page().render(function SettingsPage() {
  const user = useLoaderData<SettingsData>();
  const result = useActionData<unknown, SettingsFailure>();
  const failure = result && !result.ok ? result : undefined;
  const values = { ...user, ...failure?.fields };
  return (
    <div className='settings-page'>
      <Title>Settings — Conduit</Title>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Your Settings</h1>
            <ErrorList errors={failure?.errors} />
            <form method='post'>
              <CsrfInput />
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
                    autoComplete='new-password'
                  />
                </fieldset>
                <button type='submit' className='btn btn-lg btn-primary pull-xs-right'>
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

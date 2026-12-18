import { CsrfInput, Form, page, Title, useLoaderData } from '@putnami/web';
import type { Viewer } from '../../lib/types';
import { ErrorList } from '../../ui/ErrorList';
import { useFormFailure } from '../../ui/forms';

export default page().render(function SettingsPage() {
  const { user } = useLoaderData<{ user: Viewer }>();
  const failure = useFormFailure();
  const value = (field: 'image' | 'username' | 'bio' | 'email') => failure?.values[field] ?? user[field] ?? '';
  return (
    <div className='settings-page'>
      <Title>Settings — Conduit</Title>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-6 offset-md-3 col-xs-12'>
            <h1 className='text-xs-center'>Your Settings</h1>
            <ErrorList errors={failure?.errors} />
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
                    autoComplete='new-password'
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
              <button className='btn btn-outline-danger' type='submit'>
                Or click here to logout.
              </button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
});

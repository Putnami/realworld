import { CsrfInput, Form, page, useActionData, useLoaderData } from '@putnami/web';
import { ErrorList } from '../../components/ErrorList';
import type { FormFailure, SessionUser } from '../../lib/view';

export default page().render(function SettingsPage() {
  const { user } = useLoaderData<{ user: SessionUser }>();
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <div className='settings-page'>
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
                <button type='submit' className='btn btn-lg btn-primary pull-xs-right'>
                  Update Settings
                </button>
              </fieldset>
            </Form>
            <hr />
            <Form method='post'>
              <CsrfInput />
              <input type='hidden' name='intent' value='logout' />
              <button type='submit' className='btn btn-outline-danger'>
                Or click here to logout.
              </button>
            </Form>
            <hr />
            <h2>Your data</h2>
            <p>
              <a href='/api/user/export' download='conduit-export.json' data-testid='export-data'>
                Export my data
              </a>
            </p>
            <Form method='post'>
              <CsrfInput />
              <input type='hidden' name='intent' value='delete' />
              <p>Deleting your account deletes everything you have here. It cannot be undone.</p>
              <fieldset className='form-group'>
                <input
                  className='form-control'
                  type='password'
                  name='currentPassword'
                  placeholder='Current Password'
                  aria-label='Current password'
                  autoComplete='current-password'
                  data-testid='delete-password'
                />
              </fieldset>
              <button type='submit' className='btn btn-outline-danger' data-testid='delete-account'>
                Delete my account
              </button>
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
});

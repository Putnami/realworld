import { CsrfInput, Form } from '@putnami/web';
import type { Profile } from '../lib/types';

export function FollowButton({ profile }: { profile: Profile }) {
  return (
    <Form method='post' className='inline-form'>
      <CsrfInput />
      <input type='hidden' name='intent' value={profile.following ? 'unfollow' : 'follow'} />
      <input type='hidden' name='username' value={profile.username} />
      <button
        type='submit'
        className={`btn btn-sm action-btn ${profile.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
      >
        <i className='ion-plus-round' />
        {` ${profile.following ? 'Unfollow' : 'Follow'} ${profile.username}`}
      </button>
    </Form>
  );
}

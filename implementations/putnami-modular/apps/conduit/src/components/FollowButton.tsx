import { CsrfInput } from '@putnami/web';
import type { ProfileView } from '../lib/types';

/** Follow or unfollow `profile`, posted to the action of the page at `action`. */
export function FollowButton({ profile, action }: { profile: ProfileView; action: string }) {
  return (
    <form method='post' action={action} style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value={profile.following ? 'unfollow' : 'follow'} />
      <input type='hidden' name='username' value={profile.username} />
      <button
        type='submit'
        className={`btn btn-sm action-btn ${profile.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
      >
        <i className='ion-plus-round' />
        &nbsp; {profile.following ? `Unfollow ${profile.username}` : `Follow ${profile.username}`}
      </button>
    </form>
  );
}

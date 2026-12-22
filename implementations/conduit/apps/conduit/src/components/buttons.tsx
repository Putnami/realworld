import { CsrfInput, Form } from '@putnami/web';
import type { Profile } from 'profiles';

interface FavoriteProps {
  slug: string;
  favorited: boolean;
  count: number;
  redirectTo: string;
  label?: 'compact' | 'article';
}

/** Favorite / Unfavorite: a form posted to the article's action, which redirects back. */
export function FavoriteButton({ slug, favorited, count, redirectTo, label = 'compact' }: FavoriteProps) {
  const className = `btn btn-sm ${favorited ? 'btn-primary' : 'btn-outline-primary'}${label === 'compact' ? ' pull-xs-right' : ''}`;
  return (
    <Form method='post' action={`/article/${slug}`} style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value={favorited ? 'unfavorite' : 'favorite'} />
      <input type='hidden' name='redirectTo' value={redirectTo} />
      <button type='submit' className={className}>
        <i className='ion-heart' />
        {label === 'compact' ? (
          <> {count}</>
        ) : (
          <>
            &nbsp; {favorited ? 'Unfavorite' : 'Favorite'} Article <span className='counter'>({count})</span>
          </>
        )}
      </button>
    </Form>
  );
}

/** Follow / Unfollow a user: a form posted to the action of the page it sits on. */
export function FollowButton({ profile, action }: { profile: Profile; action?: string }) {
  return (
    <Form method='post' action={action} style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value={profile.following ? 'unfollow' : 'follow'} />
      <input type='hidden' name='username' value={profile.username} />
      <button
        type='submit'
        className={`btn btn-sm action-btn ${profile.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
      >
        <i className='ion-plus-round' />
        &nbsp; {profile.following ? 'Unfollow' : 'Follow'} {profile.username}
      </button>
    </Form>
  );
}

/** Block / Unblock a user: a form posted to the action of the page it sits on. */
export function BlockButton({ username, blocked }: { username: string; blocked: boolean }) {
  return (
    <Form method='post' style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value={blocked ? 'unblock' : 'block'} />
      <input type='hidden' name='username' value={username} />
      <button
        type='submit'
        data-testid='block-button'
        style={{ marginRight: '0.5rem' }}
        className={`btn btn-sm action-btn ${blocked ? 'btn-secondary' : 'btn-outline-secondary'}`}
      >
        {blocked ? 'Unblock' : 'Block'}
      </button>
    </Form>
  );
}

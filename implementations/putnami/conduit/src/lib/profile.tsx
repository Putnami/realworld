import type { ArticlePreview } from '../server/articles';
import type { Profile } from '../server/users';
import { ArticleList, avatar, PostForm } from './view';

export interface ProfileData {
  profile: Profile | null;
  username: string;
  tab: 'articles' | 'favorites';
  isSelf?: boolean;
  loggedIn?: boolean;
  articles?: ArticlePreview[];
  articlesCount?: number;
  page?: number;
  url?: string;
}

/** Follow or unfollow an author: a form that posts to the author's profile. */
export function FollowButton({ profile, redirectTo }: { profile: Profile; redirectTo: string }) {
  return (
    <PostForm
      action={`/profile/${encodeURIComponent(profile.username)}`}
      intent={profile.following ? 'unfollow' : 'follow'}
      redirectTo={redirectTo}
    >
      <button
        type='submit'
        className={`btn btn-sm action-btn ${profile.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
      >
        <i className='ion-plus-round' />
        &nbsp; {profile.following ? `Unfollow ${profile.username}` : `Follow ${profile.username}`}
      </button>
    </PostForm>
  );
}

export function ProfileView({ data }: { data: ProfileData }) {
  const { profile, username, tab } = data;
  if (!profile) {
    return (
      <div className='profile-page'>
        <div className='user-info'>
          <div className='container'>
            <h4>Profile not found</h4>
            <p>No user is called {username}.</p>
          </div>
        </div>
      </div>
    );
  }
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const tabHref = tab === 'articles' ? base : `${base}/favorites`;
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt={profile.username} />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {data.isSelf ? (
                <a href='/settings' className='btn btn-sm btn-outline-secondary action-btn'>
                  <i className='ion-gear-a' />
                  &nbsp; Edit Profile Settings
                </a>
              ) : (
                <FollowButton profile={profile} redirectTo={data.url ?? base} />
              )}
            </div>
          </div>
        </div>
      </div>
      <div className='container'>
        <div className='row'>
          <div className='col-xs-12 col-md-10 offset-md-1'>
            <div className='articles-toggle'>
              <ul className='nav nav-pills outline-active'>
                <li className='nav-item'>
                  <a className={`nav-link${tab === 'articles' ? ' active' : ''}`} href={base}>
                    My Articles
                  </a>
                </li>
                <li className='nav-item'>
                  <a className={`nav-link${tab === 'favorites' ? ' active' : ''}`} href={`${base}/favorites`}>
                    Favorited Articles
                  </a>
                </li>
              </ul>
            </div>
            <ArticleList
              articles={data.articles ?? []}
              articlesCount={data.articlesCount ?? 0}
              page={data.page ?? 1}
              pageHref={(n) => `${tabHref}?page=${n}`}
              redirectTo={data.url ?? base}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

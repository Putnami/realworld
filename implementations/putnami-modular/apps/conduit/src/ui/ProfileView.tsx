import { CsrfInput, useLoaderData } from '@putnami/web';
import type { Profile } from 'profiles';
import type { ProfileData } from '../lib/profile-loader';
import { avatar } from '../lib/view';
import { ArticleList } from './ArticleList';
import { Shell } from './Shell';

/** Edit the settings on one's own profile, follow or unfollow another's. */
function ProfileAction({ profile, mine, signedIn }: { profile: Profile; mine: boolean; signedIn: boolean }) {
  if (mine) {
    return (
      <a className='btn btn-sm btn-outline-secondary action-btn' href='/settings'>
        <i className='ion-gear-a' />
        &nbsp; Edit Profile Settings
      </a>
    );
  }
  if (!signedIn) {
    return (
      <a className='btn btn-sm btn-outline-secondary action-btn' href='/register'>
        <i className='ion-plus-round' />
        &nbsp; Follow {profile.username}
      </a>
    );
  }
  return (
    <form method='post'>
      <CsrfInput />
      <input type='hidden' name='username' value={profile.username} />
      <button
        className={
          profile.following ? 'btn btn-sm btn-secondary action-btn' : 'btn btn-sm btn-outline-secondary action-btn'
        }
        type='submit'
        name='intent'
        value={profile.following ? 'unfollow' : 'follow'}
      >
        <i className='ion-plus-round' />
        &nbsp; {profile.following ? 'Unfollow' : 'Follow'} {profile.username}
      </button>
    </form>
  );
}

/** A profile: who the user is, a follow button or a link to the settings, and its articles. */
export function ProfileView() {
  const { user, profile, tab, page, articles, articlesCount } = useLoaderData<ProfileData>();
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const mine = user?.username === profile.username;
  return (
    <Shell user={user} active={mine ? 'profile' : 'none'}>
      <div className='profile-page'>
        <div className='user-info'>
          <div className='container'>
            <div className='row'>
              <div className='col-xs-12 col-md-10 offset-md-1'>
                <img src={avatar(profile.image)} className='user-img' alt='' width={100} height={100} />
                <h4>{profile.username}</h4>
                <p>{profile.bio ?? ''}</p>
                <ProfileAction profile={profile} mine={mine} signedIn={user !== null} />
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
                    <a className={tab === 'articles' ? 'nav-link active' : 'nav-link'} href={base}>
                      My Articles
                    </a>
                  </li>
                  <li className='nav-item'>
                    <a className={tab === 'favorites' ? 'nav-link active' : 'nav-link'} href={`${base}/favorites`}>
                      Favorited Articles
                    </a>
                  </li>
                </ul>
              </div>
              <ArticleList
                articles={articles}
                articlesCount={articlesCount}
                page={page}
                base={tab === 'articles' ? base : `${base}/favorites`}
              />
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

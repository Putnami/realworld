import { CsrfInput, Form, Link } from '@putnami/web';
import type { ArticlePreview } from '../articles';
import type { Profile } from '../users';
import { ArticleList } from './ArticleList';
import { avatar } from './format';

export interface ProfileData {
  profile: Profile;
  articles: ArticlePreview[];
  articlesCount: number;
  page: number;
  tab: 'articles' | 'favorites';
  viewer: string | null;
}

/** A profile: its user info, the follow or settings button, and its articles or favorites. */
export function ProfileView({ data }: { data: ProfileData }) {
  const { profile } = data;
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const tabBase = data.tab === 'favorites' ? `${base}/favorites` : base;
  const pageHref = (n: number) => (n > 1 ? `${tabBase}?page=${n}` : tabBase);
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt={profile.username} />
              <h4>{profile.username}</h4>
              {profile.bio ? <p>{profile.bio}</p> : null}
              {data.viewer === profile.username ? (
                <Link to='/settings' className='btn btn-sm btn-outline-secondary action-btn'>
                  <i className='ion-gear-a' />
                  &nbsp; Edit Profile Settings
                </Link>
              ) : data.viewer ? (
                <Form method='post' action={base} style={{ display: 'inline' }}>
                  <CsrfInput />
                  <input type='hidden' name='returnTo' value={pageHref(data.page)} />
                  <button
                    type='submit'
                    name='intent'
                    value={profile.following ? 'unfollow' : 'follow'}
                    className={`btn btn-sm action-btn ${profile.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
                  >
                    <i className='ion-plus-round' />
                    &nbsp; {profile.following ? 'Unfollow' : 'Follow'} {profile.username}
                  </button>
                </Form>
              ) : (
                <Link to='/login' className='btn btn-sm btn-outline-secondary action-btn'>
                  <i className='ion-plus-round' />
                  &nbsp; Follow {profile.username}
                </Link>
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
                  <Link to={base} className={`nav-link${data.tab === 'articles' ? ' active' : ''}`}>
                    My Articles
                  </Link>
                </li>
                <li className='nav-item'>
                  <Link to={`${base}/favorites`} className={`nav-link${data.tab === 'favorites' ? ' active' : ''}`}>
                    Favorited Articles
                  </Link>
                </li>
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              pageHref={pageHref}
              returnTo={pageHref(data.page)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

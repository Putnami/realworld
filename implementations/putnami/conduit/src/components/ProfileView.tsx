import { CsrfInput, Form, Link, Title } from '@putnami/web';
import { avatarOf } from '../lib/avatar';
import type { ArticlePage, Profile } from '../lib/types';
import { ArticleList } from './ArticleList';

export interface ProfileData extends ArticlePage {
  profile: Profile;
  isSelf: boolean;
  signedIn: boolean;
  tab: 'articles' | 'favorites';
  page: number;
}

/** A user's profile with their articles or their favorites. */
export function ProfileView({ data }: { data: ProfileData }) {
  const { profile } = data;
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const tabBase = data.tab === 'favorites' ? `${base}/favorites` : base;
  const pageHref = (n: number) => (n > 1 ? `${tabBase}?page=${n}` : tabBase);
  return (
    <div className='profile-page'>
      <Title>{`${profile.username} — Conduit`}</Title>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatarOf(profile.image)} className='user-img' alt={profile.username} />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {data.isSelf ? (
                <Link to='/settings' className='btn btn-sm btn-outline-secondary action-btn'>
                  <i className='ion-gear-a' />
                  &nbsp; Edit Profile Settings
                </Link>
              ) : data.signedIn ? (
                <Form method='post' action={base} style={{ display: 'inline' }}>
                  <CsrfInput />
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
              back={pageHref(data.page)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

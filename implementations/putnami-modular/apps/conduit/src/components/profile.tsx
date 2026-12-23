import { CsrfInput, Form, Link, useRouteLoaderData } from '@putnami/web';
import { avatarOf, type LayoutData } from '../lib/format';
import type { ProfileData } from '../server/profile';
import { ArticleList } from './article-preview';

export function ProfileView({ data }: { data: ProfileData }) {
  const { user } = useRouteLoaderData<LayoutData>('root-layout');
  const { profile } = data;
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const mine = user?.username === profile.username;
  const tabBase = data.tab === 'favorites' ? `${base}/favorites` : base;
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatarOf(profile.image)} className='user-img' alt='' />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {mine ? (
                <Link to='/settings' className='btn btn-sm btn-outline-secondary action-btn'>
                  <i className='ion-gear-a' />
                  &nbsp; Edit Profile Settings
                </Link>
              ) : user ? (
                <Form method='post' style={{ display: 'inline' }}>
                  <CsrfInput />
                  <button
                    type='submit'
                    name='intent'
                    value={profile.following ? 'unfollow' : 'follow'}
                    className='btn btn-sm btn-outline-secondary action-btn'
                  >
                    <i className='ion-plus-round' />
                    &nbsp; {`${profile.following ? 'Unfollow' : 'Follow'} ${profile.username}`}
                  </button>
                </Form>
              ) : null}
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
              hrefOf={(n) => (n > 1 ? `${tabBase}?page=${n}` : tabBase)}
              empty={<div className='article-preview'>No articles are here... yet.</div>}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

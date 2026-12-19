import { avatar } from '../lib/format';
import type { ProfileData } from '../server/profile';
import { ArticleList } from './articles';
import { PostForm } from './forms';

/** A profile page: who the user is, a follow button, and their articles or favorites. */
export function ProfileView({ data }: { data: ProfileData }) {
  const { profile } = data;
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const tabBase = data.tab === 'favorites' ? `${base}/favorites` : base;
  const pageHref = (n: number) => (n === 1 ? tabBase : `${tabBase}?page=${n}`);
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt='' width={100} height={100} />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {data.own ? (
                <a className='btn btn-sm btn-outline-secondary action-btn' href='/settings'>
                  <i className='ion-gear-a' />
                  &nbsp; Edit Profile Settings
                </a>
              ) : data.signedIn ? (
                <PostForm
                  action={base}
                  intent={profile.following ? 'unfollow' : 'follow'}
                  fields={{ returnTo: pageHref(data.page) }}
                >
                  <button type='submit' className='btn btn-sm btn-outline-secondary action-btn'>
                    <i className='ion-plus-round' />
                    &nbsp; {profile.following ? 'Unfollow' : 'Follow'} {profile.username}
                  </button>
                </PostForm>
              ) : (
                <form method='get' action='/login' style={{ display: 'inline' }}>
                  <button type='submit' className='btn btn-sm btn-outline-secondary action-btn'>
                    <i className='ion-plus-round' />
                    &nbsp; Follow {profile.username}
                  </button>
                </form>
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
                  <a className={data.tab === 'articles' ? 'nav-link active' : 'nav-link'} href={base}>
                    My Articles
                  </a>
                </li>
                <li className='nav-item'>
                  <a className={data.tab === 'favorites' ? 'nav-link active' : 'nav-link'} href={`${base}/favorites`}>
                    Favorited Articles
                  </a>
                </li>
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              pageHref={pageHref}
              returnTo={pageHref(data.page)}
              signedIn={data.signedIn}
              empty={<div className='article-preview'>No articles are here... yet.</div>}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

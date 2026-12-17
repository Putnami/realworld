import { CsrfInput } from '@putnami/web';
import type { ArticleDto, ProfileDto } from '../lib/types';
import { avatar } from '../lib/view';
import { ArticleList } from './ArticleList';

export interface ProfileData {
  profile: ProfileDto;
  tab: 'articles' | 'favorites';
  articles: ArticleDto[];
  articlesCount: number;
  page: number;
  pageSize: number;
  viewer: string | null;
}

export function Profile({ data }: { data: ProfileData }) {
  const { profile, viewer } = data;
  const home = `/profile/${encodeURIComponent(profile.username)}`;
  const base = data.tab === 'favorites' ? `${home}/favorites` : home;
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt={profile.username} />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {viewer === profile.username ? (
                <a className='btn btn-sm btn-outline-secondary action-btn' href='/settings'>
                  <i className='ion-gear-a' />
                  &nbsp; Edit Profile Settings
                </a>
              ) : viewer ? (
                <form method='post' style={{ display: 'inline' }}>
                  <CsrfInput />
                  <input type='hidden' name='intent' value={profile.following ? 'unfollow' : 'follow'} />
                  <button
                    type='submit'
                    className={`btn btn-sm ${profile.following ? 'btn-secondary' : 'btn-outline-secondary'} action-btn`}
                  >
                    <i className='ion-plus-round' />
                    &nbsp; {`${profile.following ? 'Unfollow' : 'Follow'} ${profile.username}`}
                  </button>
                </form>
              ) : (
                <a
                  className='btn btn-sm btn-outline-secondary action-btn'
                  href={`/login?returnTo=${encodeURIComponent(home)}`}
                >
                  <i className='ion-plus-round' />
                  &nbsp; {`Follow ${profile.username}`}
                </a>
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
                  <a className={`nav-link${data.tab === 'articles' ? ' active' : ''}`} href={home}>
                    My Articles
                  </a>
                </li>
                <li className='nav-item'>
                  <a className={`nav-link${data.tab === 'favorites' ? ' active' : ''}`} href={`${home}/favorites`}>
                    Favorited Articles
                  </a>
                </li>
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              pageSize={data.pageSize}
              base={base}
              signedIn={Boolean(viewer)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

import { CsrfInput, Form } from '@putnami/web';
import type { ProfileData } from '../users/profile.query';
import { ArticleList, Pagination } from './components';
import { avatar } from './format';

export function ProfileView({ data }: { data: ProfileData }) {
  const { profile } = data;
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const tabBase = data.tab === 'articles' ? base : `${base}/favorites`;
  const pageHref = (n: number) => (n === 1 ? tabBase : `${tabBase}?page=${n}`);
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt={profile.username} />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {data.viewer === profile.username ? (
                <a className='btn btn-sm btn-outline-secondary action-btn' href='/settings'>
                  <i className='ion-gear-a' /> Edit Profile Settings
                </a>
              ) : data.viewer ? (
                <Form method='post' action={base}>
                  <CsrfInput />
                  <input type='hidden' name='intent' value={profile.following ? 'unfollow' : 'follow'} />
                  <button type='submit' className='btn btn-sm btn-outline-secondary action-btn'>
                    <i className='ion-plus-round' />
                    {` ${profile.following ? 'Unfollow' : 'Follow'} ${profile.username}`}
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
                  <a className={`nav-link${data.tab === 'articles' ? ' active' : ''}`} href={base}>
                    My Articles
                  </a>
                </li>
                <li className='nav-item'>
                  <a className={`nav-link${data.tab === 'favorites' ? ' active' : ''}`} href={`${base}/favorites`}>
                    Favorited Articles
                  </a>
                </li>
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              signedIn={data.viewer !== null}
              back={data.page === 1 ? tabBase : pageHref(data.page)}
            />
            <Pagination count={data.articlesCount} page={data.page} href={pageHref} />
          </div>
        </div>
      </div>
    </div>
  );
}

import { CsrfInput, Form, Link } from '@putnami/web';
import { ArticleList, Pagination } from './article-preview';
import { avatar } from './avatar';
import type { ArticleList as List, Profile } from './types';

export interface ProfileData {
  profile: Profile;
  own: boolean;
  tab: 'articles' | 'favorites';
  page: number;
  list: List;
}

/** A profile: the user, the follow or settings button, and the user's or favorited articles. */
export function ProfileView({ data }: { data: ProfileData }) {
  const { profile, own, tab, page, list } = data;
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const path = tab === 'favorites' ? `${base}/favorites` : base;
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt={profile.username} />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {own ? (
                <Link to='/settings' className='btn btn-sm btn-outline-secondary action-btn'>
                  <i className='ion-gear-a' /> Edit Profile Settings
                </Link>
              ) : (
                <Form method='post' action={path}>
                  <CsrfInput />
                  <input type='hidden' name='intent' value={profile.following ? 'unfollow' : 'follow'} />
                  <button type='submit' className='btn btn-sm btn-outline-secondary action-btn'>
                    <i className='ion-plus-round' />
                    {` ${profile.following ? 'Unfollow' : 'Follow'} ${profile.username}`}
                  </button>
                </Form>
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
                  <Link to={base} className={`nav-link${tab === 'articles' ? ' active' : ''}`}>
                    My Articles
                  </Link>
                </li>
                <li className='nav-item'>
                  <Link to={`${base}/favorites`} className={`nav-link${tab === 'favorites' ? ' active' : ''}`}>
                    Favorited Articles
                  </Link>
                </li>
              </ul>
            </div>
            <ArticleList articles={list.articles} returnTo={page > 1 ? `${path}?page=${page}` : path} />
            <Pagination count={list.articlesCount} page={page} base={path} />
          </div>
        </div>
      </div>
    </div>
  );
}

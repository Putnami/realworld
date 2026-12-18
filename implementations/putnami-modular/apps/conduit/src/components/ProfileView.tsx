import type { ArticleListData, ProfileView as Profile } from '../lib/types';
import { avatar } from '../lib/format';
import { ArticleList } from './ArticleList';
import { FollowButton } from './FollowButton';

export interface ProfilePageData {
  profile: Profile;
  list: ArticleListData;
  tab: 'articles' | 'favorites';
  isSelf: boolean;
  signedIn: boolean;
  path: string;
}

export function ProfileView({ data }: { data: ProfilePageData }) {
  const { profile, list, tab, isSelf, signedIn, path } = data;
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const tabBase = tab === 'favorites' ? `${base}/favorites` : base;
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt='' width={100} height={100} />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {isSelf ? (
                <a className='btn btn-sm btn-outline-secondary action-btn' href='/settings'>
                  <i className='ion-gear-a' />
                  &nbsp; Edit Profile Settings
                </a>
              ) : signedIn ? (
                <FollowButton profile={profile} action={path} />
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
              data={list}
              pageHref={(n) => (n === 1 ? tabBase : `${tabBase}?page=${n}`)}
              returnTo={path}
              signedIn={signedIn}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

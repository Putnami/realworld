import { Link, Title } from '@putnami/web';
import { avatar, type Profile } from '../lib/types';
import type { FeedData } from '../server/web';
import { ArticleList } from './ArticleList';
import { FollowButton } from './FollowButton';
import { useViewer } from './viewer';

export interface ProfileData {
  profile: Profile;
  feed: FeedData;
  tab: 'articles' | 'favorites';
}

export function ProfileView({ profile, feed, tab }: ProfileData) {
  const viewer = useViewer();
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const tabBase = tab === 'favorites' ? `${base}/favorites` : base;
  return (
    <div className='profile-page'>
      <Title>{`${profile.username} — Conduit`}</Title>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt={profile.username} />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {viewer?.username === profile.username ? (
                <Link className='btn btn-sm btn-outline-secondary action-btn' to='/settings'>
                  <i className='ion-gear-a' /> Edit Profile Settings
                </Link>
              ) : (
                viewer && <FollowButton profile={profile} />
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
                  <Link className={`nav-link${tab === 'articles' ? ' active' : ''}`} to={base}>
                    My Articles
                  </Link>
                </li>
                <li className='nav-item'>
                  <Link className={`nav-link${tab === 'favorites' ? ' active' : ''}`} to={`${base}/favorites`}>
                    Favorited Articles
                  </Link>
                </li>
              </ul>
            </div>
            <ArticleList
              articles={feed.articles}
              page={feed.page}
              pageCount={feed.pageCount}
              pageHref={(n) => (n > 1 ? `${tabBase}?page=${n}` : tabBase)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

import { Link } from '@putnami/web';
import { avatar } from '../lib/view';
import type { ProfilePageData } from '../web/profile';
import { ArticleList } from './ArticleList';
import { FollowButton } from './buttons';

export function ProfileView({ data }: { data: ProfilePageData }) {
  const { profile } = data;
  if (!profile) {
    return (
      <div className='profile-page'>
        <div className='user-info'>
          <div className='container'>
            <h4>Profile not found</h4>
          </div>
        </div>
      </div>
    );
  }
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const listBase = data.tab === 'favorites' ? `${base}/favorites` : base;
  const hrefOf = (page: number) => (page > 1 ? `${listBase}?page=${page}` : listBase);
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt='' />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              {data.isSelf ? (
                <Link to='/settings' className='btn btn-sm btn-outline-secondary action-btn'>
                  <i className='ion-gear-a' />
                  &nbsp; Edit Profile Settings
                </Link>
              ) : data.signedIn ? (
                <FollowButton profile={profile} />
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
                  <Link className={`nav-link${data.tab === 'articles' ? ' active' : ''}`} to={base}>
                    My Articles
                  </Link>
                </li>
                <li className='nav-item'>
                  <Link className={`nav-link${data.tab === 'favorites' ? ' active' : ''}`} to={`${base}/favorites`}>
                    Favorited Articles
                  </Link>
                </li>
              </ul>
            </div>
            <ArticleList
              articles={data.articles}
              articlesCount={data.articlesCount}
              page={data.page}
              hrefOf={hrefOf}
              here={hrefOf(data.page)}
              signedIn={data.signedIn}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

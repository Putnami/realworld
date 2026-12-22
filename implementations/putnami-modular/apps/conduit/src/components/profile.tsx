import { CsrfInput, Form, Link } from '@putnami/web';
import type { ArticleSummary } from 'articles';
import type { Profile } from 'profiles';
import { ArticleList, avatar } from './ui';

export interface ProfileData {
  profile: Profile;
  tab: 'articles' | 'favorites';
  page: number;
  articles: ArticleSummary[];
  articlesCount: number;
  me: string | null;
}

function ProfileAction({ profile, me, back }: { profile: Profile; me: string | null; back: string }) {
  if (me === profile.username) {
    return (
      <Link to='/settings' className='btn btn-sm btn-outline-secondary action-btn'>
        <i className='ion-gear-a' /> Edit Profile Settings
      </Link>
    );
  }
  if (!me) {
    return (
      <form method='get' action='/login'>
        <button type='submit' className='btn btn-sm btn-outline-secondary action-btn'>
          <i className='ion-plus-round' />
          &nbsp; Follow {profile.username}
        </button>
      </form>
    );
  }
  return (
    <Form method='post' action={`/profile/${encodeURIComponent(profile.username)}`}>
      <CsrfInput />
      <input type='hidden' name='back' value={back} />
      <button
        type='submit'
        name='intent'
        value={profile.following ? 'unfollow' : 'follow'}
        className={`btn btn-sm action-btn ${profile.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
      >
        <i className='ion-plus-round' />
        &nbsp; {profile.following ? `Unfollow ${profile.username}` : `Follow ${profile.username}`}
      </button>
    </Form>
  );
}

export function ProfileView({ data }: { data: ProfileData }) {
  const { profile, tab, page, me } = data;
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const tabBase = tab === 'favorites' ? `${base}/favorites` : base;
  const href = (n: number) => `${tabBase}?page=${n}`;
  return (
    <div className='profile-page'>
      <div className='user-info'>
        <div className='container'>
          <div className='row'>
            <div className='col-xs-12 col-md-10 offset-md-1'>
              <img src={avatar(profile.image)} className='user-img' alt={profile.username} width={100} height={100} />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ''}</p>
              <ProfileAction profile={profile} me={me} back={page > 1 ? href(page) : tabBase} />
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
            <ArticleList
              articles={data.articles}
              count={data.articlesCount}
              page={page}
              href={href}
              back={page > 1 ? href(page) : tabBase}
              signedIn={Boolean(me)}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

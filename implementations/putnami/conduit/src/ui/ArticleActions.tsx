import { CsrfInput, Form, Link } from '@putnami/web';
import type { Article } from '../articles';
import { avatar, formatDate } from './format';

/** The meta block of an article: author, date, and follow/favorite or edit/delete buttons. */
export function ArticleActions({ article, viewer }: { article: Article; viewer: string | null }) {
  const profile = `/profile/${encodeURIComponent(article.author.username)}`;
  const mine = viewer === article.author.username;
  return (
    <div className='article-meta'>
      <Link to={profile}>
        <img src={avatar(article.author.image)} alt={article.author.username} />
      </Link>
      <div className='info'>
        <Link to={profile} className='author'>
          {article.author.username}
        </Link>
        <span className='date'>{formatDate(article.createdAt)}</span>
      </div>
      {mine ? (
        <span>
          <Link to={`/editor/${article.slug}`} className='btn btn-sm btn-outline-secondary'>
            <i className='ion-edit' /> Edit Article
          </Link>
          &nbsp;&nbsp;
          <Form method='post' action={`/article/${article.slug}`} style={{ display: 'inline' }}>
            <CsrfInput />
            <button className='btn btn-sm btn-outline-danger' type='submit' name='intent' value='delete'>
              <i className='ion-trash-a' /> Delete Article
            </button>
          </Form>
        </span>
      ) : (
        <span>
          <Form method='post' action={`/article/${article.slug}`} style={{ display: 'inline' }}>
            <CsrfInput />
            <input type='hidden' name='author' value={article.author.username} />
            <button
              className={`btn btn-sm ${article.author.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
              type='submit'
              name='intent'
              value={article.author.following ? 'unfollow' : 'follow'}
            >
              <i className='ion-plus-round' />
              &nbsp; {article.author.following ? 'Unfollow' : 'Follow'} {article.author.username}
            </button>
          </Form>
          &nbsp;&nbsp;
          <Form method='post' action={`/article/${article.slug}`} style={{ display: 'inline' }}>
            <CsrfInput />
            <button
              className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
              type='submit'
              name='intent'
              value={article.favorited ? 'unfavorite' : 'favorite'}
            >
              <i className='ion-heart' />
              &nbsp; {article.favorited ? 'Unfavorite' : 'Favorite'} Article{' '}
              <span className='counter'>({article.favoritesCount})</span>
            </button>
          </Form>
        </span>
      )}
    </div>
  );
}

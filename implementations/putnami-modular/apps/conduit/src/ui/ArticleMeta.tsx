import { CsrfInput } from '@putnami/web';
import type { Article } from 'articles';
import { avatar, type CurrentUser, formatDate } from '../lib/view';

const inline = { display: 'inline' } as const;

/** Edit and delete, for the article's author. */
function AuthorActions({ slug }: { slug: string }) {
  return (
    <>
      <a className='btn btn-sm btn-outline-secondary' href={`/editor/${encodeURIComponent(slug)}`}>
        <i className='ion-edit' /> Edit Article
      </a>{' '}
      <form method='post' style={inline}>
        <CsrfInput />
        <button className='btn btn-sm btn-outline-danger' type='submit' name='intent' value='delete-article'>
          <i className='ion-trash-a' /> Delete Article
        </button>
      </form>
    </>
  );
}

/** Follow the author and favorite the article, for another signed-in user. */
function ReaderActions({ article }: { article: Article }) {
  const { author, favorited } = article;
  return (
    <>
      <form method='post' style={inline}>
        <CsrfInput />
        <input type='hidden' name='username' value={author.username} />
        <button
          className={author.following ? 'btn btn-sm btn-secondary' : 'btn btn-sm btn-outline-secondary'}
          type='submit'
          name='intent'
          value={author.following ? 'unfollow' : 'follow'}
        >
          <i className='ion-plus-round' />
          &nbsp; {author.following ? 'Unfollow' : 'Follow'} {author.username}
        </button>
      </form>
      &nbsp;&nbsp;
      <form method='post' style={inline}>
        <CsrfInput />
        <button
          className={favorited ? 'btn btn-sm btn-primary' : 'btn btn-sm btn-outline-primary'}
          type='submit'
          name='intent'
          value={favorited ? 'unfavorite' : 'favorite'}
        >
          <i className='ion-heart' />
          &nbsp; {favorited ? 'Unfavorite' : 'Favorite'} Article{' '}
          <span className='counter'>({article.favoritesCount})</span>
        </button>
      </form>
    </>
  );
}

/** The author, the date and the actions of an article: edit and delete for its author, follow and favorite for others. */
export function ArticleMeta({ article, user }: { article: Article; user: CurrentUser | null }) {
  const profile = `/profile/${encodeURIComponent(article.author.username)}`;
  const mine = user?.username === article.author.username;
  return (
    <div className='article-meta'>
      <a href={profile}>
        <img src={avatar(article.author.image)} alt='' width={32} height={32} />
      </a>
      <div className='info'>
        <a href={profile} className='author'>
          {article.author.username}
        </a>
        <span className='date'>{formatDate(article.createdAt)}</span>
      </div>
      {mine ? <AuthorActions slug={article.slug} /> : user ? <ReaderActions article={article} /> : null}
    </div>
  );
}

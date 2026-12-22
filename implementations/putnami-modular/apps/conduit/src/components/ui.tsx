import { CsrfInput, Form, Link } from '@putnami/web';
import type { ArticleSummary } from 'articles';
import type { Profile } from 'profiles';

export const DEFAULT_AVATAR = '/default-avatar.svg';
export const PAGE_SIZE = 10;

export const avatar = (image: string | null | undefined) => (image && image.trim() !== '' ? image : DEFAULT_AVATAR);

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

export function ErrorList({ errors }: { errors?: string[] | undefined }) {
  if (!errors || errors.length === 0) return null;
  return (
    <ul className='error-messages'>
      {errors.map((error) => (
        <li key={error}>{error}</li>
      ))}
    </ul>
  );
}

export function AuthorLine({ author, date }: { author: Profile; date: string }) {
  return (
    <>
      <Link to={`/profile/${encodeURIComponent(author.username)}`}>
        <img src={avatar(author.image)} alt={author.username} width={32} height={32} />
      </Link>
      <div className='info'>
        <Link to={`/profile/${encodeURIComponent(author.username)}`} className='author'>
          {author.username}
        </Link>
        <span className='date'>{formatDate(date)}</span>
      </div>
    </>
  );
}

/** A favorite toggle that posts to the article's own action, then comes back here. */
export function FavoriteButton({
  article,
  back,
  signedIn,
}: {
  article: ArticleSummary;
  back: string;
  signedIn: boolean;
}) {
  const className = `btn btn-sm pull-xs-right ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`;
  if (!signedIn) {
    return (
      <form method='get' action='/login' className='pull-xs-right'>
        <button type='submit' className={className}>
          <i className='ion-heart' /> {article.favoritesCount}
        </button>
      </form>
    );
  }
  return (
    <Form method='post' action={`/article/${article.slug}`} className='pull-xs-right'>
      <CsrfInput />
      <input type='hidden' name='back' value={back} />
      <button type='submit' name='intent' value={article.favorited ? 'unfavorite' : 'favorite'} className={className}>
        <i className='ion-heart' /> {article.favoritesCount}
      </button>
    </Form>
  );
}

export function ArticlePreview({
  article,
  back,
  signedIn,
}: {
  article: ArticleSummary;
  back: string;
  signedIn: boolean;
}) {
  return (
    <div className='article-preview'>
      <div className='article-meta'>
        <AuthorLine author={article.author} date={article.createdAt} />
        <FavoriteButton article={article} back={back} signedIn={signedIn} />
      </div>
      <Link to={`/article/${article.slug}`} className='preview-link'>
        <h1>{article.title}</h1>
        <p>{article.description}</p>
        <span>Read more...</span>
        <ul className='tag-list'>
          {article.tagList.map((tag) => (
            <li key={tag} className='tag-default tag-pill tag-outline'>
              {tag}
            </li>
          ))}
        </ul>
      </Link>
    </div>
  );
}

export function Pagination({ count, page, href }: { count: number; page: number; href: (page: number) => string }) {
  const pages = Math.ceil(count / PAGE_SIZE);
  if (pages <= 1) return null;
  return (
    <ul className='pagination'>
      {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
        <li key={n} className={`page-item${n === page ? ' active' : ''}`}>
          <Link to={href(n)} className='page-link'>
            {String(n)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function ArticleList({
  articles,
  count,
  page,
  href,
  back,
  signedIn,
  empty,
}: {
  empty?: React.ReactNode;
  articles: ArticleSummary[];
  count: number;
  page: number;
  href: (page: number) => string;
  back: string;
  signedIn: boolean;
}) {
  if (articles.length === 0) {
    return <div className='article-preview empty-feed-message'>{empty ?? 'No articles are here... yet.'}</div>;
  }
  return (
    <>
      {articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} back={back} signedIn={signedIn} />
      ))}
      <Pagination count={count} page={page} href={href} />
    </>
  );
}

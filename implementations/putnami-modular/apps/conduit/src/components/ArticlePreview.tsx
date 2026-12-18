import { CsrfInput } from '@putnami/web';
import { avatar, formatDate } from '../lib/format';
import type { ArticleView } from '../lib/types';

export function ArticlePreview({
  article,
  returnTo,
  signedIn,
}: {
  article: ArticleView;
  returnTo: string;
  signedIn: boolean;
}) {
  return (
    <div className='article-preview'>
      <div className='article-meta'>
        <a href={`/profile/${article.author.username}`}>
          <img src={avatar(article.author.image)} alt='' width={32} height={32} />
        </a>
        <div className='info'>
          <a href={`/profile/${article.author.username}`} className='author'>
            {article.author.username}
          </a>
          <span className='date'>{formatDate(article.createdAt)}</span>
        </div>
        {signedIn ? (
          <form method='post' action={returnTo} className='pull-xs-right'>
            <CsrfInput />
            <input type='hidden' name='intent' value={article.favorited ? 'unfavorite' : 'favorite'} />
            <input type='hidden' name='slug' value={article.slug} />
            <button type='submit' className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}>
              <i className='ion-heart' /> {article.favoritesCount}
            </button>
          </form>
        ) : (
          <button type='button' disabled className='btn btn-sm btn-outline-primary pull-xs-right'>
            <i className='ion-heart' /> {article.favoritesCount}
          </button>
        )}
      </div>
      <a href={`/article/${article.slug}`} className='preview-link'>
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
      </a>
    </div>
  );
}

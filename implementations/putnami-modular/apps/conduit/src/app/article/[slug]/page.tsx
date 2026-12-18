import { CsrfInput, page, useActionData, useLoaderData } from '@putnami/web';
import { ErrorList } from '../../../components/ErrorList';
import { FollowButton } from '../../../components/FollowButton';
import { avatar, formatDate } from '../../../lib/format';
import type { FormFailure } from '../../../lib/types';
import type { ArticlePageData } from './loader';

function Intent({
  intent,
  children,
  className,
  testId,
}: {
  intent: string;
  children: React.ReactNode;
  className: string;
  testId?: string;
}) {
  return (
    <form method='post' style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value={intent} />
      <button type='submit' className={className} data-testid={testId}>
        {children}
      </button>
    </form>
  );
}

export default page().render(function ArticlePage() {
  const { article, comments, viewer, bookmarked } = useLoaderData<ArticlePageData>();
  const result = useActionData<unknown, FormFailure>();
  const path = `/article/${article.slug}`;
  const own = viewer?.username === article.author.username;
  return (
    <div className='article-page'>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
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
            {own ? (
              <>
                <a className='btn btn-sm btn-outline-secondary' href={`/editor/${article.slug}`}>
                  <i className='ion-edit' /> Edit Article
                </a>
                &nbsp;&nbsp;
                <Intent intent='delete' className='btn btn-sm btn-outline-danger'>
                  <i className='ion-trash-a' /> Delete Article
                </Intent>
              </>
            ) : viewer ? (
              <>
                <FollowButton profile={article.author} action={path} />
                &nbsp;&nbsp;
                <Intent
                  intent={article.favorited ? 'unfavorite' : 'favorite'}
                  className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
                >
                  <i className='ion-heart' />
                  &nbsp; {article.favorited ? 'Unfavorite Article' : 'Favorite Article'}{' '}
                  <span className='counter'>({article.favoritesCount})</span>
                </Intent>
              </>
            ) : null}
            {viewer ? (
              <>
                &nbsp;&nbsp;
                <Intent
                  intent={bookmarked ? 'unbookmark' : 'bookmark'}
                  className={`btn btn-sm ${bookmarked ? 'btn-secondary' : 'btn-outline-secondary'}`}
                  testId='bookmark-button'
                >
                  {bookmarked ? 'Unbookmark' : 'Bookmark'}
                </Intent>
              </>
            ) : null}
          </div>
        </div>
      </div>

      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: rendered on the server with raw HTML escaped */}
            <div dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
            <ul className='tag-list'>
              {article.tagList.map((tag) => (
                <li key={tag} className='tag-default tag-pill tag-outline'>
                  {tag}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <hr />

        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            <ErrorList errors={result && !result.ok ? result.errors : undefined} />
            {viewer ? (
              <form method='post' className='card comment-form'>
                <CsrfInput />
                <input type='hidden' name='intent' value='comment' />
                <div className='card-block'>
                  <textarea className='form-control' name='body' placeholder='Write a comment...' rows={3} />
                </div>
                <div className='card-footer'>
                  <img src={avatar(viewer.image)} className='comment-author-img' alt='' width={30} height={30} />
                  <button type='submit' className='btn btn-sm btn-primary'>
                    Post Comment
                  </button>
                </div>
              </form>
            ) : (
              <p>
                <a href='/register'>Sign up</a> or sign in to add comments on this article.
              </p>
            )}

            {comments.map((comment) => (
              <div className='card' key={comment.id}>
                <div className='card-block'>
                  <p className='card-text'>{comment.body}</p>
                </div>
                <div className='card-footer'>
                  <a href={`/profile/${comment.author.username}`} className='comment-author'>
                    <img
                      src={avatar(comment.author.image)}
                      className='comment-author-img'
                      alt=''
                      width={20}
                      height={20}
                    />
                  </a>
                  &nbsp;
                  <a href={`/profile/${comment.author.username}`} className='comment-author'>
                    {comment.author.username}
                  </a>
                  <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                  {viewer?.username === comment.author.username && (
                    <span className='mod-options'>
                      <form method='post' style={{ display: 'inline' }}>
                        <CsrfInput />
                        <input type='hidden' name='intent' value='delete-comment' />
                        <input type='hidden' name='commentId' value={comment.id} />
                        <button
                          type='submit'
                          aria-label='Delete comment'
                          style={{ border: 0, background: 'none', padding: 0, color: 'inherit' }}
                        >
                          <i className='ion-trash-a' />
                        </button>
                      </form>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

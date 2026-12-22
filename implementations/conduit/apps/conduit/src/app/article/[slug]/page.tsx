import { CsrfInput, Form, Link, page, useActionData, useLoaderData } from '@putnami/web';
import type { Article } from '../../../articles';
import { FavoriteButton, FollowButton } from '../../../components/buttons';
import { ErrorList } from '../../../components/ErrorList';
import { avatar, type FormFailure, formatDate, type SessionUser } from '../../../lib/view';
import type { ArticlePageData } from '../../../web/article';

function BookmarkButton({ bookmarked }: { bookmarked: boolean }) {
  return (
    <Form method='post' style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value={bookmarked ? 'unbookmark' : 'bookmark'} />
      <button
        type='submit'
        data-testid='bookmark-button'
        className={`btn btn-sm ${bookmarked ? 'btn-secondary' : 'btn-outline-secondary'}`}
      >
        {bookmarked ? 'Unbookmark' : 'Bookmark'}
      </button>
    </Form>
  );
}

function ArticleMeta({ article, viewer }: { article: Article; viewer: SessionUser | null }) {
  const isAuthor = viewer?.username === article.author.username;
  return (
    <div className='article-meta'>
      <Link to={`/profile/${article.author.username}`}>
        <img src={avatar(article.author.image)} alt='' />
      </Link>
      <div className='info'>
        <Link to={`/profile/${article.author.username}`} className='author'>
          {article.author.username}
        </Link>
        <span className='date'>{formatDate(article.createdAt)}</span>
      </div>
      {isAuthor ? (
        <>
          <Link className='btn btn-sm btn-outline-secondary' to={`/editor/${article.slug}`}>
            <i className='ion-edit' /> Edit Article
          </Link>
          &nbsp;&nbsp;
          <Form method='post' style={{ display: 'inline' }}>
            <CsrfInput />
            <input type='hidden' name='intent' value='delete' />
            <button type='submit' className='btn btn-sm btn-outline-danger'>
              <i className='ion-trash-a' /> Delete Article
            </button>
          </Form>
        </>
      ) : viewer ? (
        <>
          <FollowButton profile={article.author} />
          &nbsp;&nbsp;
          <FavoriteButton
            slug={article.slug}
            favorited={article.favorited}
            count={article.favoritesCount}
            redirectTo={`/article/${article.slug}`}
            label='article'
          />
        </>
      ) : null}
    </div>
  );
}

export default page().render(function ArticlePage() {
  const { article, comments, viewer, bookmarked } = useLoaderData<ArticlePageData>();
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  if (!article) {
    return (
      <div className='article-page'>
        <div className='container page'>
          <p>Article not found.</p>
        </div>
      </div>
    );
  }
  return (
    <div className='article-page'>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <ArticleMeta article={article} viewer={viewer} />
          {viewer ? <BookmarkButton bookmarked={bookmarked} /> : null}
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* The body is rendered on the server from escaped Markdown. */}
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: escaped before rendering */}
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
        <div className='article-actions'>
          <ArticleMeta article={article} viewer={viewer} />
        </div>
        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            <ErrorList errors={failed?.errors} />
            {viewer ? (
              <Form method='post' className='card comment-form' key={`comment-form-${comments.length}`}>
                <CsrfInput />
                <input type='hidden' name='intent' value='comment' />
                <div className='card-block'>
                  <textarea className='form-control' name='body' placeholder='Write a comment...' rows={3} />
                </div>
                <div className='card-footer'>
                  <img src={avatar(viewer.image)} className='comment-author-img' alt='' />
                  <button type='submit' className='btn btn-sm btn-primary'>
                    Post Comment
                  </button>
                </div>
              </Form>
            ) : (
              <p>
                <Link to='/register'>Sign up</Link> or sign in to add comments on this article.
              </p>
            )}
            {comments.map((comment) => (
              <div className='card' key={comment.id}>
                <div className='card-block'>
                  <p className='card-text'>{comment.body}</p>
                </div>
                <div className='card-footer'>
                  <Link to={`/profile/${comment.author.username}`} className='comment-author'>
                    <img src={avatar(comment.author.image)} className='comment-author-img' alt='' />
                  </Link>
                  &nbsp;
                  <Link to={`/profile/${comment.author.username}`} className='comment-author'>
                    {comment.author.username}
                  </Link>
                  <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                  {viewer?.username === comment.author.username ? (
                    <span className='mod-options'>
                      <Form method='post' style={{ display: 'inline' }}>
                        <CsrfInput />
                        <input type='hidden' name='intent' value='deleteComment' />
                        <input type='hidden' name='commentId' value={String(comment.id)} />
                        <button
                          type='submit'
                          aria-label='Delete comment'
                          style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer' }}
                        >
                          <i className='ion-trash-a' />
                        </button>
                      </Form>
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

import { CsrfInput, page, Title, useActionData, useLoaderData } from '@putnami/web';
import { avatar, formatDate } from '../../../lib/view';
import { ArticleMeta } from '../../../ui/ArticleMeta';
import { BookmarkButton } from '../../../ui/BookmarkButton';
import { ErrorList } from '../../../ui/ErrorList';
import { Shell } from '../../../ui/Shell';
import type { CommentFailure } from './action';
import type { ArticlePageData } from './loader';

export default page().render(function ArticlePage() {
  const { user, article, bodyHtml, comments, bookmarked } = useLoaderData<ArticlePageData>();
  const result = useActionData<unknown, CommentFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <Shell user={user} active='none'>
      <Title>{`${article.title} — Conduit`}</Title>
      <div className='article-page'>
        <div className='banner'>
          <div className='container'>
            <h1>{article.title}</h1>
            <ArticleMeta article={article} user={user} />
            {bookmarked === null ? null : <BookmarkButton bookmarked={bookmarked} />}
          </div>
        </div>
        <div className='container page'>
          <div className='row article-content'>
            <div className='col-md-12'>
              {/* biome-ignore lint/security/noDangerouslySetInnerHtml: the server's markdown renderer escapes raw HTML and unsafe URLs */}
              <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />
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
            <ArticleMeta article={article} user={user} />
          </div>
          <div className='row'>
            <div className='col-xs-12 col-md-8 offset-md-2'>
              {user ? (
                <>
                  <ErrorList errors={failed?.errors} />
                  <form method='post' className='card comment-form' key={comments.length}>
                    <CsrfInput />
                    <div className='card-block'>
                      <textarea
                        className='form-control'
                        name='body'
                        placeholder='Write a comment...'
                        rows={3}
                        defaultValue={failed?.body ?? ''}
                      />
                    </div>
                    <div className='card-footer'>
                      <img src={avatar(user.image)} className='comment-author-img' alt='' width={20} height={20} />
                      <button className='btn btn-sm btn-primary' type='submit' name='intent' value='comment'>
                        Post Comment
                      </button>
                    </div>
                  </form>
                </>
              ) : (
                <p>
                  Sign in from the navigation bar, or <a href='/register'>sign up</a>, to add comments on this article.
                </p>
              )}
              {comments.map((comment) => {
                const profile = `/profile/${encodeURIComponent(comment.author.username)}`;
                return (
                  <div className='card' key={comment.id}>
                    <div className='card-block'>
                      <p className='card-text'>{comment.body}</p>
                    </div>
                    <div className='card-footer'>
                      <a href={profile} className='comment-author'>
                        <img
                          src={avatar(comment.author.image)}
                          className='comment-author-img'
                          alt=''
                          width={20}
                          height={20}
                        />
                      </a>
                      &nbsp;
                      <a href={profile} className='comment-author'>
                        {comment.author.username}
                      </a>
                      <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                      {user?.username === comment.author.username ? (
                        <form method='post' style={{ display: 'inline' }}>
                          <CsrfInput />
                          <input type='hidden' name='commentId' value={comment.id} />
                          <span className='mod-options'>
                            <button
                              type='submit'
                              name='intent'
                              value='delete-comment'
                              aria-label='Delete comment'
                              style={{ background: 'none', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }}
                            >
                              <i className='ion-trash-a' />
                            </button>
                          </span>
                        </form>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
});

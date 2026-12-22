import { CsrfInput, Form, Link, page, useActionData, useLoaderData } from '@putnami/web';
import type { ArticleSummary } from 'articles';
import type { Comment } from 'comments';
import { AuthorLine, avatar, ErrorList, formatDate } from '../../../components/ui';
import type { FormFailure } from '../../../lib/forms';

interface ArticleData {
  article: ArticleSummary & { bodyHtml: string };
  comments: Comment[];
  me: { username: string; image: string | null } | null;
  bookmarked: boolean;
}

function Actions({ article, me }: Pick<ArticleData, 'article' | 'me'>) {
  const author = article.author.username;
  if (me && me.username === author) {
    return (
      <>
        <Link to={`/editor/${article.slug}`} className='btn btn-sm btn-outline-secondary'>
          <i className='ion-edit' /> Edit Article
        </Link>{' '}
        <Form method='post' style={{ display: 'inline' }}>
          <CsrfInput />
          <button className='btn btn-sm btn-outline-danger' type='submit' name='intent' value='delete'>
            <i className='ion-trash-a' /> Delete Article
          </button>
        </Form>
      </>
    );
  }
  if (!me) {
    return (
      <form method='get' action='/login' style={{ display: 'inline' }}>
        <button type='submit' className='btn btn-sm btn-outline-secondary'>
          <i className='ion-plus-round' /> Follow {author}
        </button>{' '}
        <button type='submit' className='btn btn-sm btn-outline-primary'>
          <i className='ion-heart' /> Favorite Article <span className='counter'>({article.favoritesCount})</span>
        </button>
      </form>
    );
  }
  return (
    <>
      <Form method='post' style={{ display: 'inline' }}>
        <CsrfInput />
        <input type='hidden' name='username' value={author} />
        <button
          className={`btn btn-sm ${article.author.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
          type='submit'
          name='intent'
          value={article.author.following ? 'unfollow' : 'follow'}
        >
          <i className='ion-plus-round' /> {article.author.following ? `Unfollow ${author}` : `Follow ${author}`}
        </button>
      </Form>{' '}
      <Form method='post' style={{ display: 'inline' }}>
        <CsrfInput />
        <button
          className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
          type='submit'
          name='intent'
          value={article.favorited ? 'unfavorite' : 'favorite'}
        >
          <i className='ion-heart' /> {article.favorited ? 'Unfavorite' : 'Favorite'} Article{' '}
          <span className='counter'>({article.favoritesCount})</span>
        </button>
      </Form>
    </>
  );
}

function BookmarkButton({ bookmarked }: { bookmarked: boolean }) {
  return (
    <Form method='post' style={{ display: 'inline' }}>
      <CsrfInput />
      <button
        data-testid='bookmark-button'
        className={`btn btn-sm ${bookmarked ? 'btn-secondary' : 'btn-outline-secondary'}`}
        type='submit'
        name='intent'
        value={bookmarked ? 'unbookmark' : 'bookmark'}
      >
        {bookmarked ? 'Unbookmark' : 'Bookmark'}
      </button>
    </Form>
  );
}

export default page().render(function ArticlePage() {
  const { article, comments, me, bookmarked } = useLoaderData<ArticleData>();
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <div className='article-page'>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <div className='article-meta'>
            <AuthorLine author={article.author} date={article.createdAt} />
            <Actions article={article} me={me} />
            {me ? <BookmarkButton bookmarked={bookmarked} /> : null}
          </div>
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: the server renders the Markdown with raw HTML escaped and unsafe URLs dropped */}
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
          <div className='article-meta'>
            <AuthorLine author={article.author} date={article.createdAt} />
            <Actions article={article} me={me} />
          </div>
        </div>
        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            <ErrorList errors={failed?.errors} />
            {me ? (
              <Form method='post' className='card comment-form' key={`comment-form-${comments.length}`}>
                <CsrfInput />
                <div className='card-block'>
                  <textarea className='form-control' name='body' placeholder='Write a comment...' rows={3} />
                </div>
                <div className='card-footer'>
                  <img src={avatar(me.image)} className='comment-author-img' alt='' width={20} height={20} />
                  <button className='btn btn-sm btn-primary' type='submit' name='intent' value='comment'>
                    Post Comment
                  </button>
                </div>
              </Form>
            ) : (
              <p>
                Sign in or <Link to='/register'>sign up</Link> to add comments on this article.
              </p>
            )}
            {comments.map((comment) => (
              <div className='card' key={comment.id}>
                <div className='card-block'>
                  <p className='card-text'>{comment.body}</p>
                </div>
                <div className='card-footer'>
                  <Link to={`/profile/${encodeURIComponent(comment.author.username)}`} className='comment-author'>
                    <img
                      src={avatar(comment.author.image)}
                      className='comment-author-img'
                      alt=''
                      width={20}
                      height={20}
                    />
                  </Link>
                  &nbsp;
                  <Link to={`/profile/${encodeURIComponent(comment.author.username)}`} className='comment-author'>
                    {comment.author.username}
                  </Link>
                  <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                  {me && me.username === comment.author.username && (
                    <span className='mod-options'>
                      <Form method='post' style={{ display: 'inline' }}>
                        <CsrfInput />
                        <input type='hidden' name='commentId' value={String(comment.id)} />
                        <button type='submit' name='intent' value='deleteComment' aria-label='Delete comment'>
                          <i className='ion-trash-a' />
                        </button>
                      </Form>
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

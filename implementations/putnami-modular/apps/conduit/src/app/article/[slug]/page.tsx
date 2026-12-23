import { CsrfInput, Form, Link, page, useActionData, useLoaderData, useRouteLoaderData } from '@putnami/web';
import type { Article } from 'articles';
import type { Comment } from 'comments';
import { ArticleMeta } from '../../../components/article-preview';
import { ErrorMessages } from '../../../components/errors';
import { avatarOf, formatDate, type LayoutData } from '../../../lib/format';
import type { FormFailure } from '../../../server/forms';

interface ArticleData {
  article: Article;
  html: string;
  comments: Comment[];
  bookmarked: boolean;
}

/** The private bookmark toggle, shown once, to a signed-in reader. */
function BookmarkButton({ bookmarked }: { bookmarked: boolean }) {
  return (
    <Form method='post' style={{ display: 'inline' }}>
      <CsrfInput />
      <button
        type='submit'
        name='intent'
        value={bookmarked ? 'unbookmark' : 'bookmark'}
        data-testid='bookmark-button'
        className='btn btn-sm btn-outline-secondary'
      >
        {bookmarked ? 'Unbookmark' : 'Bookmark'}
      </button>
    </Form>
  );
}

function Actions({ article, mine, signedIn }: { article: Article; mine: boolean; signedIn: boolean }) {
  if (mine) {
    return (
      <>
        <Link to={`/editor/${article.slug}`} className='btn btn-sm btn-outline-secondary'>
          <i className='ion-edit' /> Edit Article
        </Link>
        &nbsp;&nbsp;
        <Form method='post' style={{ display: 'inline' }}>
          <CsrfInput />
          <button type='submit' name='intent' value='delete' className='btn btn-sm btn-outline-danger'>
            <i className='ion-trash-a' /> Delete Article
          </button>
        </Form>
      </>
    );
  }
  if (!signedIn) return null;
  return (
    <>
      <Form method='post' style={{ display: 'inline' }}>
        <CsrfInput />
        <input type='hidden' name='username' value={article.author.username} />
        <button
          type='submit'
          name='intent'
          value={article.author.following ? 'unfollow' : 'follow'}
          className='btn btn-sm btn-outline-secondary'
        >
          <i className='ion-plus-round' />
          &nbsp; {`${article.author.following ? 'Unfollow' : 'Follow'} ${article.author.username}`}
        </button>
      </Form>
      &nbsp;&nbsp;
      <Form method='post' style={{ display: 'inline' }}>
        <CsrfInput />
        <button
          type='submit'
          name='intent'
          value={article.favorited ? 'unfavorite' : 'favorite'}
          className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
        >
          <i className='ion-heart' />
          &nbsp; {article.favorited ? 'Unfavorite Article' : 'Favorite Article'}{' '}
          <span className='counter'>{`(${article.favoritesCount})`}</span>
        </button>
      </Form>
    </>
  );
}

export default page().render(function ArticlePage() {
  const { article, html, comments, bookmarked } = useLoaderData<ArticleData>();
  const { user } = useRouteLoaderData<LayoutData>('root-layout');
  const result = useActionData<unknown, FormFailure>();
  const failure = result && !result.ok ? result : undefined;
  const mine = user?.username === article.author.username;
  return (
    <div className='article-page'>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <div className='article-meta'>
            <ArticleMeta article={article} />
            <Actions article={article} mine={mine} signedIn={!!user} />
            {user && (
              <>
                &nbsp;&nbsp;
                <BookmarkButton bookmarked={bookmarked} />
              </>
            )}
          </div>
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: renderMarkdown escapes the source before it adds any tag. */}
            <div dangerouslySetInnerHTML={{ __html: html }} />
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
            <ArticleMeta article={article} />
            <Actions article={article} mine={mine} signedIn={!!user} />
          </div>
        </div>
        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            <ErrorMessages errors={failure?.errors} />
            {user ? (
              <Form method='post' className='card comment-form'>
                <CsrfInput />
                <div className='card-block'>
                  <textarea className='form-control' name='body' placeholder='Write a comment...' rows={3} />
                </div>
                <div className='card-footer'>
                  <img src={avatarOf(user.image)} className='comment-author-img' alt='' />
                  <button className='btn btn-sm btn-primary' type='submit' name='intent' value='comment'>
                    Post Comment
                  </button>
                </div>
              </Form>
            ) : (
              <p>
                <Link to='/register'>Sign up</Link> to add comments on this article (or sign in from the menu).
              </p>
            )}
            {comments.map((comment) => (
              <div className='card' key={comment.id}>
                <div className='card-block'>
                  <p className='card-text'>{comment.body}</p>
                </div>
                <div className='card-footer'>
                  <Link to={`/profile/${comment.author.username}`} className='comment-author'>
                    <img src={avatarOf(comment.author.image)} className='comment-author-img' alt='' />
                  </Link>
                  &nbsp;
                  <Link to={`/profile/${comment.author.username}`} className='comment-author'>
                    {comment.author.username}
                  </Link>
                  <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                  {user?.username === comment.author.username && (
                    <span className='mod-options'>
                      <Form method='post' style={{ display: 'inline' }}>
                        <CsrfInput />
                        <input type='hidden' name='commentId' value={String(comment.id)} />
                        <button
                          type='submit'
                          name='intent'
                          value='delete-comment'
                          style={{ border: 0, background: 'none', padding: 0 }}
                        >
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

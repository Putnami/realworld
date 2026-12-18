import { CsrfInput, page, useLoaderData } from '@putnami/web';
import { FollowButton } from '../../../lib/profile';
import { avatar, formatDate, PostForm } from '../../../lib/view';
import type { Article, Comment } from '../../../server/articles';

interface ArticleData {
  article: Article | null;
  html?: string;
  comments?: Comment[];
  viewer: { username: string; image: string | null } | null;
}

function Meta({ article, viewer }: { article: Article; viewer: ArticleData['viewer'] }) {
  const here = `/article/${encodeURIComponent(article.slug)}`;
  const profile = `/profile/${encodeURIComponent(article.author.username)}`;
  const own = viewer?.username === article.author.username;
  return (
    <div className='article-meta'>
      <a href={profile}>
        <img src={avatar(article.author.image)} alt={article.author.username} />
      </a>
      <div className='info'>
        <a href={profile} className='author'>
          {article.author.username}
        </a>
        <span className='date'>{formatDate(article.createdAt)}</span>
      </div>
      {own ? (
        <>
          <a href={`/editor/${encodeURIComponent(article.slug)}`} className='btn btn-sm btn-outline-secondary'>
            <i className='ion-edit' /> Edit Article
          </a>
          &nbsp;&nbsp;
          <PostForm action={here} intent='delete'>
            <button type='submit' className='btn btn-sm btn-outline-danger'>
              <i className='ion-trash-a' /> Delete Article
            </button>
          </PostForm>
        </>
      ) : (
        <>
          <FollowButton profile={article.author} redirectTo={here} />
          &nbsp;&nbsp;
          <PostForm action={here} intent={article.favorited ? 'unfavorite' : 'favorite'}>
            <button type='submit' className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}>
              <i className='ion-heart' />
              &nbsp; {article.favorited ? 'Unfavorite Article' : 'Favorite Article'}{' '}
              <span className='counter'>{`(${article.favoritesCount})`}</span>
            </button>
          </PostForm>
        </>
      )}
    </div>
  );
}

export default page().render(function ArticlePage() {
  const { article, html, comments, viewer } = useLoaderData<ArticleData>();
  if (!article) {
    return (
      <div className='article-page'>
        <div className='container page'>
          <h1>Article not found</h1>
          <p>
            <a href='/'>Back to the global feed</a>
          </p>
        </div>
      </div>
    );
  }
  const here = `/article/${encodeURIComponent(article.slug)}`;
  return (
    <div className='article-page'>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <Meta article={article} viewer={viewer} />
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: Markdown rendered on the server, raw HTML escaped. */}
            <div dangerouslySetInnerHTML={{ __html: html ?? '' }} />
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
          <Meta article={article} viewer={viewer} />
        </div>
        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            {viewer ? (
              <form method='post' action={here} className='card comment-form'>
                <CsrfInput />
                <input type='hidden' name='intent' value='comment' />
                <div className='card-block'>
                  <textarea className='form-control' name='body' placeholder='Write a comment...' rows={3} />
                </div>
                <div className='card-footer'>
                  <img src={avatar(viewer.image)} className='comment-author-img' alt={viewer.username} />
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
            {(comments ?? []).map((comment) => {
              const author = `/profile/${encodeURIComponent(comment.author.username)}`;
              return (
                <div className='card' key={comment.id}>
                  <div className='card-block'>
                    <p className='card-text'>{comment.body}</p>
                  </div>
                  <div className='card-footer'>
                    <a href={author} className='comment-author'>
                      <img
                        src={avatar(comment.author.image)}
                        className='comment-author-img'
                        alt={comment.author.username}
                      />
                    </a>
                    &nbsp;
                    <a href={author} className='comment-author'>
                      {comment.author.username}
                    </a>
                    <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                    {viewer?.username === comment.author.username ? (
                      <span className='mod-options'>
                        <PostForm action={here} intent='deleteComment'>
                          <input type='hidden' name='commentId' value={String(comment.id)} />
                          <button
                            type='submit'
                            className='btn btn-link'
                            style={{ padding: 0, border: 0 }}
                            aria-label='Delete comment'
                          >
                            <i className='ion-trash-a' />
                          </button>
                        </PostForm>
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
});

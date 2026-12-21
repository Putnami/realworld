import { CsrfInput, Form, Link, page, Title, useActionData, useLoaderData } from '@putnami/web';
import { avatar, formatDate } from '../../../ui/avatar';
import { ErrorMessages } from '../../../ui/errors';
import type { Article, Viewer } from '../../../ui/types';
import type { ArticleFailure } from './action';
import type { ArticleData } from './loader';

/** A form of the article page: its intent and fields go to the article's action. */
function IntentForm({
  intent,
  children,
  fields,
}: {
  intent: string;
  children: React.ReactNode;
  fields?: Record<string, string>;
}) {
  return (
    <Form method='post' style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value={intent} />
      {Object.entries(fields ?? {}).map(([name, value]) => (
        <input key={name} type='hidden' name={name} value={value} />
      ))}
      {children}
    </Form>
  );
}

function ArticleMeta({
  article,
  viewer,
  favoriteLabel,
}: {
  article: Article;
  viewer: Viewer | null;
  favoriteLabel: string;
}) {
  const profile = `/profile/${encodeURIComponent(article.author.username)}`;
  const own = viewer?.username === article.author.username;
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
      {own ? (
        <>
          <Link to={`/editor/${article.slug}`} className='btn btn-sm btn-outline-secondary'>
            <i className='ion-edit' /> Edit Article
          </Link>{' '}
          <IntentForm intent='delete'>
            <button type='submit' className='btn btn-sm btn-outline-danger'>
              <i className='ion-trash-a' /> Delete Article
            </button>
          </IntentForm>
        </>
      ) : (
        <>
          <IntentForm
            intent={article.author.following ? 'unfollow' : 'follow'}
            fields={{ username: article.author.username }}
          >
            <button type='submit' className='btn btn-sm btn-outline-secondary'>
              <i className='ion-plus-round' />
              {` ${article.author.following ? 'Unfollow' : 'Follow'} ${article.author.username}`}
            </button>
          </IntentForm>{' '}
          <IntentForm intent={article.favorited ? 'unfavorite' : 'favorite'}>
            <button type='submit' className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}>
              <i className='ion-heart' />
              {` ${article.favorited ? 'Unfavorite' : 'Favorite'} ${favoriteLabel} `}
              <span className='counter'>{`(${article.favoritesCount})`}</span>
            </button>
          </IntentForm>
        </>
      )}
    </div>
  );
}

export default page().render(function ArticlePage() {
  const { article, bodyHtml, comments, viewer } = useLoaderData<ArticleData>();
  const result = useActionData<unknown, ArticleFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <div className='article-page'>
      <Title>{`${article.title} — Conduit`}</Title>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <ArticleMeta article={article} viewer={viewer} favoriteLabel='Post' />
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: renderMarkdown escapes raw HTML and unsafe links */}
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
          <ArticleMeta article={article} viewer={viewer} favoriteLabel='Article' />
        </div>
        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            <ErrorMessages errors={failed?.errors} />
            {viewer ? (
              <Form method='post' className='card comment-form' key={comments.length}>
                <CsrfInput />
                <input type='hidden' name='intent' value='comment' />
                <div className='card-block'>
                  <textarea className='form-control' name='body' placeholder='Write a comment...' rows={3} />
                </div>
                <div className='card-footer'>
                  <img src={avatar(viewer.image)} className='comment-author-img' alt={viewer.username} />
                  <button className='btn btn-sm btn-primary' type='submit'>
                    Post Comment
                  </button>
                </div>
              </Form>
            ) : (
              <p>
                <Link to={`/login?next=/article/${article.slug}`}>Sign in</Link> or{' '}
                <Link to={`/register?next=/article/${article.slug}`}>sign up</Link> to add comments on this article.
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
                    <Link to={profile} className='comment-author'>
                      <img
                        src={avatar(comment.author.image)}
                        className='comment-author-img'
                        alt={comment.author.username}
                      />
                    </Link>
                    &nbsp;
                    <Link to={profile} className='comment-author'>
                      {comment.author.username}
                    </Link>
                    <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                    {viewer?.username === comment.author.username ? (
                      <span className='mod-options'>
                        <IntentForm intent='deleteComment' fields={{ commentId: String(comment.id) }}>
                          <button type='submit' className='btn btn-sm btn-link' aria-label='Delete comment'>
                            <i className='ion-trash-a' />
                          </button>
                        </IntentForm>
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

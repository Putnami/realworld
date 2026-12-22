import { CsrfInput, Form, Link, page, Title, useActionData, useLoaderData } from '@putnami/web';
import type { FormFailure } from '../../../auth/session';
import { ErrorList } from '../../../components/ErrorList';
import { avatarOf, formatDate } from '../../../lib/avatar';
import type { Article, Comment } from '../../../lib/types';

/** Keeps an icon clickable when its icon font has not loaded. */
const ICON = { display: 'inline-block', minWidth: '1em', minHeight: '1em' } as const;

interface ArticleData {
  article: Article;
  bodyHtml: string;
  comments: Comment[];
  viewer: { username: string; image: string | null } | null;
}

function IntentButton({
  intent,
  className,
  children,
  extra,
}: {
  intent: string;
  className: string;
  children: React.ReactNode;
  extra?: Record<string, string>;
}) {
  return (
    <Form method='post' style={{ display: 'inline' }}>
      <CsrfInput />
      {Object.entries(extra ?? {}).map(([name, value]) => (
        <input key={name} type='hidden' name={name} value={value} />
      ))}
      <button type='submit' name='intent' value={intent} className={className}>
        {children}
      </button>
    </Form>
  );
}

function ArticleMeta({ data }: { data: ArticleData }) {
  const { article, viewer } = data;
  const isAuthor = viewer?.username === article.author.username;
  return (
    <div className='article-meta'>
      <Link to={`/profile/${article.author.username}`}>
        <img src={avatarOf(article.author.image)} alt={article.author.username} />
      </Link>
      <div className='info'>
        <Link to={`/profile/${article.author.username}`} className='author'>
          {article.author.username}
        </Link>
        <span className='date'>{formatDate(article.createdAt)}</span>
      </div>
      {isAuthor ? (
        <>
          <Link to={`/editor/${article.slug}`} className='btn btn-sm btn-outline-secondary'>
            <i className='ion-edit' /> Edit Article
          </Link>{' '}
          <IntentButton intent='delete' className='btn btn-sm btn-outline-danger'>
            <i className='ion-trash-a' /> Delete Article
          </IntentButton>
        </>
      ) : (
        <>
          <IntentButton
            intent={article.author.following ? 'unfollow' : 'follow'}
            className={`btn btn-sm ${article.author.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
            extra={{ author: article.author.username }}
          >
            <i className='ion-plus-round' />
            &nbsp; {article.author.following ? 'Unfollow' : 'Follow'} {article.author.username}
          </IntentButton>
          &nbsp;&nbsp;
          <IntentButton
            intent={article.favorited ? 'unfavorite' : 'favorite'}
            className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}
          >
            <i className='ion-heart' />
            &nbsp; {article.favorited ? 'Unfavorite Article' : 'Favorite Article'}{' '}
            <span className='counter'>({article.favoritesCount})</span>
          </IntentButton>
        </>
      )}
    </div>
  );
}

export default page().render(function ArticlePage() {
  const data = useLoaderData<ArticleData>();
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  const { article, comments, viewer } = data;
  return (
    <div className='article-page'>
      <Title>{`${article.title} — Conduit`}</Title>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <ArticleMeta data={data} />
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: the loader renders the Markdown with raw HTML escaped (src/lib/markdown.ts) */}
            <div dangerouslySetInnerHTML={{ __html: data.bodyHtml }} />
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
          <ArticleMeta data={data} />
        </div>
        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            {viewer ? (
              <>
                <ErrorList errors={failed?.errors} />
                <Form method='post' className='card comment-form'>
                  <CsrfInput />
                  <div className='card-block'>
                    <textarea
                      key={comments.length}
                      className='form-control'
                      name='body'
                      placeholder='Write a comment...'
                      rows={3}
                    />
                  </div>
                  <div className='card-footer'>
                    <img src={avatarOf(viewer.image)} className='comment-author-img' alt={viewer.username} />
                    <button type='submit' name='intent' value='comment' className='btn btn-sm btn-primary'>
                      Post Comment
                    </button>
                  </div>
                </Form>
              </>
            ) : (
              <p>
                <Link to={`/login?from=/article/${article.slug}`}>Sign in</Link> or{' '}
                <Link to={`/register?from=/article/${article.slug}`}>sign up</Link> to add comments on this article.
              </p>
            )}
            {comments.map((comment) => (
              <div key={comment.id} className='card'>
                <div className='card-block'>
                  <p className='card-text'>{comment.body}</p>
                </div>
                <div className='card-footer'>
                  <Link to={`/profile/${comment.author.username}`} className='comment-author'>
                    <img
                      src={avatarOf(comment.author.image)}
                      className='comment-author-img'
                      alt={comment.author.username}
                    />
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
                        <input type='hidden' name='commentId' value={String(comment.id)} />
                        <button
                          type='submit'
                          name='intent'
                          value='deleteComment'
                          style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer' }}
                          aria-label='Delete comment'
                        >
                          <i className='ion-trash-a' style={ICON} />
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

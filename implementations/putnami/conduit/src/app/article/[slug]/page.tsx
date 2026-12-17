import { CsrfInput, page, Title, useLoaderData } from '@putnami/web';
import type { ArticleDto, CommentDto } from '../../../lib/types';
import { avatar, formatDate } from '../../../lib/view';

interface ArticleData {
  article: ArticleDto;
  html: string;
  comments: CommentDto[];
  bookmarked: boolean;
  viewer: { username: string; image: string | null } | null;
}

function IntentButton({
  intent,
  className,
  children,
  extra,
  testId,
}: {
  intent: string;
  className: string;
  children: React.ReactNode;
  extra?: Record<string, string>;
  testId?: string;
}) {
  return (
    <form method='post' style={{ display: 'inline' }}>
      <CsrfInput />
      <input type='hidden' name='intent' value={intent} />
      {Object.entries(extra ?? {}).map(([name, value]) => (
        <input key={name} type='hidden' name={name} value={value} />
      ))}
      <button type='submit' className={className} data-testid={testId}>
        {children}
      </button>
    </form>
  );
}

function signIn(slug: string) {
  return `/login?returnTo=${encodeURIComponent(`/article/${encodeURIComponent(slug)}`)}`;
}

function ArticleMeta({ data }: { data: ArticleData }) {
  const { article, viewer } = data;
  const author = article.author;
  const profile = `/profile/${encodeURIComponent(author.username)}`;
  const own = viewer?.username === author.username;
  return (
    <div className='article-meta'>
      <a href={profile}>
        <img src={avatar(author.image)} alt={author.username} />
      </a>
      <div className='info'>
        <a href={profile} className='author'>
          {author.username}
        </a>
        <span className='date'>{formatDate(article.createdAt)}</span>
      </div>
      {own ? (
        <>
          <a className='btn btn-sm btn-outline-secondary' href={`/editor/${encodeURIComponent(article.slug)}`}>
            <i className='ion-edit' /> Edit Article
          </a>{' '}
          <IntentButton intent='delete' className='btn btn-sm btn-outline-danger'>
            <i className='ion-trash-a' /> Delete Article
          </IntentButton>
        </>
      ) : viewer ? (
        <>
          <IntentButton
            intent={author.following ? 'unfollow' : 'follow'}
            className={`btn btn-sm ${author.following ? 'btn-secondary' : 'btn-outline-secondary'}`}
            extra={{ username: author.username }}
          >
            <i className='ion-plus-round' />
            &nbsp; {`${author.following ? 'Unfollow' : 'Follow'} ${author.username}`}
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
      ) : (
        <>
          <a className='btn btn-sm btn-outline-secondary' href={signIn(article.slug)}>
            <i className='ion-plus-round' />
            &nbsp; {`Follow ${author.username}`}
          </a>
          &nbsp;&nbsp;
          <a className='btn btn-sm btn-outline-primary' href={signIn(article.slug)}>
            <i className='ion-heart' />
            &nbsp; Favorite Article <span className='counter'>({article.favoritesCount})</span>
          </a>
        </>
      )}
    </div>
  );
}

function Comment({ comment, data }: { comment: CommentDto; data: ArticleData }) {
  const profile = `/profile/${encodeURIComponent(comment.author.username)}`;
  return (
    <div className='card'>
      <div className='card-block'>
        <p className='card-text'>{comment.body}</p>
      </div>
      <div className='card-footer'>
        <a href={profile} className='comment-author'>
          <img src={avatar(comment.author.image)} className='comment-author-img' alt={comment.author.username} />
        </a>
        &nbsp;
        <a href={profile} className='comment-author'>
          {comment.author.username}
        </a>
        <span className='date-posted'>{formatDate(comment.createdAt)}</span>
        {data.viewer?.username === comment.author.username ? (
          <span className='mod-options'>
            <form method='post' style={{ display: 'inline' }}>
              <CsrfInput />
              <input type='hidden' name='intent' value='deleteComment' />
              <input type='hidden' name='commentId' value={String(comment.id)} />
              <button type='submit' aria-label='Delete comment' style={{ border: 0, background: 'none', padding: 0 }}>
                <i className='ion-trash-a' />
              </button>
            </form>
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default page().render(function ArticlePage() {
  const data = useLoaderData<ArticleData>();
  const { article, viewer } = data;
  return (
    <div className='article-page'>
      <Title>{`${article.title} — Conduit`}</Title>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <ArticleMeta data={data} />
          {viewer ? (
            <IntentButton
              intent={data.bookmarked ? 'unbookmark' : 'bookmark'}
              className={`btn btn-sm ${data.bookmarked ? 'btn-secondary' : 'btn-outline-secondary'}`}
              testId='bookmark-button'
            >
              {data.bookmarked ? 'Unbookmark' : 'Bookmark'}
            </IntentButton>
          ) : null}
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: the server renders the Markdown with raw HTML escaped and unsafe URLs dropped */}
            <div dangerouslySetInnerHTML={{ __html: data.html }} />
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
              <form method='post' className='card comment-form'>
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
                <a href={signIn(article.slug)}>Sign in</a> or <a href='/register?returnTo=%2F'>sign up</a> to add
                comments on this article.
              </p>
            )}
            {data.comments.map((comment) => (
              <Comment key={comment.id} comment={comment} data={data} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

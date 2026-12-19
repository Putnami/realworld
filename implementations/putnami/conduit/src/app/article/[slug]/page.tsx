import { CsrfInput, Form, page, useLoaderData } from '@putnami/web';
import type { Article } from '../../../articles/articles.service';
import type { Comment } from '../../../comments/comments.service';
import { FavoriteButton } from '../../../ui/components';
import { avatar, formatDate } from '../../../ui/format';

interface ArticlePageData {
  article: Article;
  bodyHtml: string;
  comments: Comment[];
  viewer: { username: string; image: string | null } | null;
  bookmarked: boolean;
}

function Intent({
  name,
  children,
  extra,
}: {
  name: string;
  children: React.ReactNode;
  extra?: Record<string, string>;
}) {
  return (
    <Form method='post' className='d-inline'>
      <CsrfInput />
      <input type='hidden' name='intent' value={name} />
      {Object.entries(extra ?? {}).map(([key, value]) => (
        <input key={key} type='hidden' name={key} value={value} />
      ))}
      {children}
    </Form>
  );
}

function ArticleMeta({ data }: { data: ArticlePageData }) {
  const { article, viewer, bookmarked } = data;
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
          <a className='btn btn-sm btn-outline-secondary' href={`/editor/${encodeURIComponent(article.slug)}`}>
            <i className='ion-edit' /> Edit Article
          </a>{' '}
          <Intent name='delete'>
            <button type='submit' className='btn btn-sm btn-outline-danger'>
              <i className='ion-trash-a' /> Delete Article
            </button>
          </Intent>
        </>
      ) : viewer ? (
        <>
          <Intent name={article.author.following ? 'unfollow' : 'follow'} extra={{ username: article.author.username }}>
            <button type='submit' className='btn btn-sm btn-outline-secondary'>
              <i className='ion-plus-round' />
              {` ${article.author.following ? 'Unfollow' : 'Follow'} ${article.author.username}`}
            </button>
          </Intent>{' '}
          <FavoriteButton article={article} back={`/article/${encodeURIComponent(article.slug)}`} label />
        </>
      ) : null}
      {viewer ? (
        <>
          {' '}
          <Intent name={bookmarked ? 'unbookmark' : 'bookmark'}>
            <button type='submit' className='btn btn-sm btn-outline-secondary' data-testid='bookmark-button'>
              {bookmarked ? 'Unbookmark' : 'Bookmark'}
            </button>
          </Intent>
        </>
      ) : null}
    </div>
  );
}

export default page().render(function ArticlePage() {
  const data = useLoaderData<ArticlePageData>();
  const { article, viewer, comments } = data;
  return (
    <div className='article-page'>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <ArticleMeta data={data} />
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: the HTML comes from renderMarkdown, which escapes raw HTML and drops unsafe links */}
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
        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            {viewer ? (
              <Form method='post' className='card comment-form' key={comments.length}>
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
              </Form>
            ) : (
              <p>Sign in or sign up to add comments on this article.</p>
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
                        alt={comment.author.username}
                      />
                    </a>
                    &nbsp;
                    <a href={profile} className='comment-author'>
                      {comment.author.username}
                    </a>
                    <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                    {viewer?.username === comment.author.username ? (
                      <span className='mod-options'>
                        <Intent name='deleteComment' extra={{ commentId: String(comment.id) }}>
                          <button type='submit' className='btn btn-sm btn-link' aria-label='Delete comment'>
                            <i className='ion-trash-a' />
                          </button>
                        </Intent>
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

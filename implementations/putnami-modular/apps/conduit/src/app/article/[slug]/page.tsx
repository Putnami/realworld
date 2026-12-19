import { page, useActionData, useLoaderData } from '@putnami/web';
import { ErrorMessages, PostForm } from '../../../components/forms';
import { avatar, formatDate } from '../../../lib/format';
import type { Article } from 'articles';
import type { Comment } from 'comments';
import type { ArticleActionFailure } from './action';
import type { ArticleData } from './loader';

function OwnerActions({ slug }: { slug: string }) {
  return (
    <>
      <a className='btn btn-sm btn-outline-secondary' href={`/editor/${encodeURIComponent(slug)}`}>
        <i className='ion-edit' /> Edit Article
      </a>
      &nbsp;&nbsp;
      <PostForm intent='delete'>
        <button type='submit' className='btn btn-sm btn-outline-danger'>
          <i className='ion-trash-a' /> Delete Article
        </button>
      </PostForm>
    </>
  );
}

function ReaderActions({ article }: { article: Article }) {
  const following = article.author.following;
  return (
    <>
      <PostForm intent={following ? 'unfollow' : 'follow'}>
        <button type='submit' className='btn btn-sm btn-outline-secondary'>
          <i className='ion-plus-round' />
          &nbsp; {following ? 'Unfollow' : 'Follow'} {article.author.username}
        </button>
      </PostForm>
      &nbsp;&nbsp;
      <PostForm intent={article.favorited ? 'unfavorite' : 'favorite'}>
        <button type='submit' className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}>
          <i className='ion-heart' />
          &nbsp; {article.favorited ? 'Unfavorite' : 'Favorite'} Article{' '}
          <span className='counter'>({article.favoritesCount})</span>
        </button>
      </PostForm>
    </>
  );
}

function VisitorActions({ article }: { article: Article }) {
  return (
    <form method='get' action='/login' style={{ display: 'inline' }}>
      <button type='submit' className='btn btn-sm btn-outline-secondary'>
        <i className='ion-plus-round' />
        &nbsp; Follow {article.author.username}
      </button>
      &nbsp;&nbsp;
      <button type='submit' className='btn btn-sm btn-outline-primary'>
        <i className='ion-heart' />
        &nbsp; Favorite Article <span className='counter'>({article.favoritesCount})</span>
      </button>
    </form>
  );
}

/** The private bookmark toggle, shown once, in the banner, to a signed-in reader. */
function BookmarkButton({ bookmarked }: { bookmarked: boolean }) {
  return (
    <PostForm intent={bookmarked ? 'unbookmark' : 'bookmark'}>
      <button type='submit' className='btn btn-sm btn-outline-secondary' data-testid='bookmark-button'>
        {bookmarked ? 'Unbookmark' : 'Bookmark'}
      </button>
    </PostForm>
  );
}

function ArticleMeta({ data, withBookmark = false }: { data: ArticleData; withBookmark?: boolean }) {
  const { article, viewer } = data;
  const author = `/profile/${encodeURIComponent(article.author.username)}`;
  let actions = <VisitorActions article={article} />;
  if (viewer?.username === article.author.username) actions = <OwnerActions slug={article.slug} />;
  else if (viewer) actions = <ReaderActions article={article} />;
  return (
    <div className='article-meta'>
      <a href={author}>
        <img src={avatar(article.author.image)} alt='' width={32} height={32} />
      </a>
      <div className='info'>
        <a href={author} className='author'>
          {article.author.username}
        </a>
        <span className='date'>{formatDate(article.createdAt)}</span>
      </div>
      {actions}
      {withBookmark && viewer ? (
        <>
          &nbsp;&nbsp;
          <BookmarkButton bookmarked={data.bookmarked} />
        </>
      ) : null}
    </div>
  );
}

function CommentCard({ comment, own }: { comment: Comment; own: boolean }) {
  const author = `/profile/${encodeURIComponent(comment.author.username)}`;
  return (
    <div className='card'>
      <div className='card-block'>
        <p className='card-text'>{comment.body}</p>
      </div>
      <div className='card-footer'>
        <a href={author} className='comment-author'>
          <img src={avatar(comment.author.image)} className='comment-author-img' alt='' width={20} height={20} />
        </a>
        &nbsp;
        <a href={author} className='comment-author'>
          {comment.author.username}
        </a>
        <span className='date-posted'>{formatDate(comment.createdAt)}</span>
        {own ? (
          <PostForm intent='deleteComment' fields={{ commentId: String(comment.id) }}>
            <span className='mod-options'>
              <button
                type='submit'
                style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer' }}
                aria-label='Delete comment'
              >
                <i className='ion-trash-a' />
              </button>
            </span>
          </PostForm>
        ) : null}
      </div>
    </div>
  );
}

export default page().render(function ArticlePage() {
  const data = useLoaderData<ArticleData>();
  const result = useActionData<unknown, ArticleActionFailure>();
  const failed = result && !result.ok ? result : undefined;
  const { article, comments, viewer } = data;
  return (
    <div className='article-page'>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <ArticleMeta data={data} withBookmark />
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: renderMarkdown escapes raw HTML and unsafe URLs on the server. */}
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
            <ErrorMessages errors={failed?.errors} />
            {viewer ? (
              <PostForm intent='comment' className='card comment-form'>
                <div className='card-block'>
                  <textarea className='form-control' name='body' placeholder='Write a comment...' rows={3} />
                </div>
                <div className='card-footer'>
                  <img src={avatar(viewer.image)} className='comment-author-img' alt='' width={30} height={30} />
                  <button type='submit' className='btn btn-sm btn-primary'>
                    Post Comment
                  </button>
                </div>
              </PostForm>
            ) : (
              <p>
                <a href='/register'>Sign up</a>, or sign in from the menu, to add comments on this article.
              </p>
            )}
            {comments.map((comment) => (
              <CommentCard key={comment.id} comment={comment} own={viewer?.username === comment.author.username} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});

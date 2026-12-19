import { page, useActionData, useLoaderData } from '@putnami/web';
import { ErrorMessages, PostForm } from '../../../components/forms';
import { avatar, formatDate } from '../../../lib/format';
import type { ArticleActionFailure } from './action';
import type { ArticleData } from './loader';

function ArticleMeta({ data }: { data: ArticleData }) {
  const { article, viewer } = data;
  const author = `/profile/${encodeURIComponent(article.author.username)}`;
  const own = viewer?.username === article.author.username;
  return (
    <div className='article-meta'>
      <a href={author}>
        <img src={avatar(article.author.image)} alt='' />
      </a>
      <div className='info'>
        <a href={author} className='author'>
          {article.author.username}
        </a>
        <span className='date'>{formatDate(article.createdAt)}</span>
      </div>
      {own ? (
        <>
          <a className='btn btn-sm btn-outline-secondary' href={`/editor/${encodeURIComponent(article.slug)}`}>
            <i className='ion-edit' /> Edit Article
          </a>
          &nbsp;&nbsp;
          <PostForm intent='delete'>
            <button type='submit' className='btn btn-sm btn-outline-danger'>
              <i className='ion-trash-a' /> Delete Article
            </button>
          </PostForm>
        </>
      ) : viewer ? (
        <>
          <PostForm intent={article.author.following ? 'unfollow' : 'follow'}>
            <button type='submit' className='btn btn-sm btn-outline-secondary'>
              <i className='ion-plus-round' />
              &nbsp; {article.author.following ? 'Unfollow' : 'Follow'} {article.author.username}
            </button>
          </PostForm>
          &nbsp;&nbsp;
          <PostForm intent={article.favorited ? 'unfavorite' : 'favorite'}>
            <button type='submit' className={`btn btn-sm ${article.favorited ? 'btn-primary' : 'btn-outline-primary'}`}>
              <i className='ion-heart' />
              &nbsp; {article.favorited ? 'Unfavorite' : 'Favorite'} Article <span className='counter'>({article.favoritesCount})</span>
            </button>
          </PostForm>
        </>
      ) : (
        <>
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
        </>
      )}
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
          <ArticleMeta data={data} />
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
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
                  <img src={avatar(viewer.image)} className='comment-author-img' alt='' />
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
            {comments.map((comment) => {
              const author = `/profile/${encodeURIComponent(comment.author.username)}`;
              return (
                <div key={comment.id} className='card'>
                  <div className='card-block'>
                    <p className='card-text'>{comment.body}</p>
                  </div>
                  <div className='card-footer'>
                    <a href={author} className='comment-author'>
                      <img src={avatar(comment.author.image)} className='comment-author-img' alt='' />
                    </a>
                    &nbsp;
                    <a href={author} className='comment-author'>
                      {comment.author.username}
                    </a>
                    <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                    {viewer?.username === comment.author.username && (
                      <PostForm intent='deleteComment' fields={{ commentId: String(comment.id) }}>
                        <span className='mod-options'>
                          <button type='submit' style={{ border: 0, background: 'none', padding: 0, cursor: 'pointer' }} aria-label='Delete comment'>
                            <i className='ion-trash-a' />
                          </button>
                        </span>
                      </PostForm>
                    )}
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

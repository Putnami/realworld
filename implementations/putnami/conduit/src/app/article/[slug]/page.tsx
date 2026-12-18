import { CsrfInput, Form, Link, page, Title, useLoaderData } from '@putnami/web';
import { type Article, avatar, formatDate } from '../../../lib/types';
import { FavoriteButton } from '../../../ui/ArticleList';
import { ErrorList } from '../../../ui/ErrorList';
import { FollowButton } from '../../../ui/FollowButton';
import { useFormFailure } from '../../../ui/forms';
import { useViewer } from '../../../ui/viewer';
import type { ArticlePageData } from './loader';

function ArticleMeta({ article }: { article: Article }) {
  const viewer = useViewer();
  const profile = `/profile/${encodeURIComponent(article.author.username)}`;
  const mine = viewer?.username === article.author.username;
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
      {mine ? (
        <>
          <Link className='btn btn-sm btn-outline-secondary' to={`/editor/${encodeURIComponent(article.slug)}`}>
            <i className='ion-edit' /> Edit Article
          </Link>{' '}
          <Form method='post' className='inline-form'>
            <CsrfInput />
            <input type='hidden' name='intent' value='delete' />
            <button type='submit' className='btn btn-sm btn-outline-danger'>
              <i className='ion-trash-a' /> Delete Article
            </button>
          </Form>
        </>
      ) : (
        viewer && (
          <>
            <FollowButton profile={article.author} />
            &nbsp;&nbsp;
            <FavoriteButton article={article} />
          </>
        )
      )}
    </div>
  );
}

export default page().render(function ArticlePage() {
  const { article, html, comments } = useLoaderData<ArticlePageData>();
  const viewer = useViewer();
  const failure = useFormFailure();
  return (
    <div className='article-page'>
      <Title>{`${article.title} — Conduit`}</Title>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <ArticleMeta article={article} />
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: the server renders the markdown with raw HTML escaped and script URLs removed */}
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
          <ArticleMeta article={article} />
        </div>
        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            {viewer ? (
              <>
                <ErrorList errors={failure?.errors} />
                <Form method='post' className='card comment-form' key={comments.length}>
                  <CsrfInput />
                  <input type='hidden' name='intent' value='comment' />
                  <div className='card-block'>
                    <textarea
                      className='form-control'
                      name='body'
                      placeholder='Write a comment...'
                      rows={3}
                      defaultValue={failure?.values['body']}
                    />
                  </div>
                  <div className='card-footer'>
                    <img src={avatar(viewer.image)} className='comment-author-img' alt={viewer.username} />
                    <button className='btn btn-sm btn-primary' type='submit'>
                      Post Comment
                    </button>
                  </div>
                </Form>
              </>
            ) : (
              <p>
                <Link to='/register'>Sign up</Link> or sign in to add comments on this article.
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
                    {viewer?.username === comment.author.username && (
                      <span className='mod-options'>
                        <Form method='post'>
                          <CsrfInput />
                          <input type='hidden' name='intent' value='delete-comment' />
                          <input type='hidden' name='commentId' value={String(comment.id)} />
                          <button type='submit' aria-label='Delete comment'>
                            <i className='ion-trash-a' />
                          </button>
                        </Form>
                      </span>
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

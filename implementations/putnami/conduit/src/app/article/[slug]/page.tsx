import { CsrfInput, Form, Link, page, useLoaderData } from '@putnami/web';
import type { Article } from '../../../articles';
import type { Comment } from '../../../comments';
import { ArticleActions, avatar, formatDate } from '../../../ui';

interface ArticleData {
  article: Article;
  bodyHtml: string;
  comments: Comment[];
  viewer: { username: string; image: string | null } | null;
}

export default page().render(function ArticlePage() {
  const { article, bodyHtml, comments, viewer } = useLoaderData<ArticleData>();
  const action = `/article/${article.slug}`;
  return (
    <div className='article-page'>
      <div className='banner'>
        <div className='container'>
          <h1>{article.title}</h1>
          <ArticleActions article={article} viewer={viewer?.username ?? null} />
        </div>
      </div>
      <div className='container page'>
        <div className='row article-content'>
          <div className='col-md-12'>
            {/* biome-ignore lint/security/noDangerouslySetInnerHtml: renderMarkdown escapes raw HTML and drops unsafe URLs */}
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
          <ArticleActions article={article} viewer={viewer?.username ?? null} />
        </div>
        <div className='row'>
          <div className='col-xs-12 col-md-8 offset-md-2'>
            {viewer ? (
              <Form method='post' action={action} className='card comment-form'>
                <CsrfInput />
                <div className='card-block'>
                  <textarea className='form-control' name='body' placeholder='Write a comment...' rows={3} />
                </div>
                <div className='card-footer'>
                  <img src={avatar(viewer.image)} className='comment-author-img' alt='' />
                  <button className='btn btn-sm btn-primary' type='submit' name='intent' value='comment'>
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
                    <Link to={profile} className='comment-author'>
                      <img src={avatar(comment.author.image)} className='comment-author-img' alt='' />
                    </Link>
                    &nbsp;
                    <Link to={profile} className='comment-author'>
                      {comment.author.username}
                    </Link>
                    <span className='date-posted'>{formatDate(comment.createdAt)}</span>
                    {viewer?.username === comment.author.username ? (
                      <Form method='post' action={action} style={{ display: 'inline' }}>
                        <CsrfInput />
                        <input type='hidden' name='commentId' value={String(comment.id)} />
                        <span className='mod-options'>
                          <button
                            type='submit'
                            name='intent'
                            value='deleteComment'
                            style={{ border: 0, background: 'none', padding: 0 }}
                          >
                            <i className='ion-trash-a' />
                          </button>
                        </span>
                      </Form>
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

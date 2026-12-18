import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser, type SessionUser } from "@/lib/session";
import { getArticle, type ArticleDto } from "@/lib/services/articles";
import { listComments } from "@/lib/services/comments";
import { AppError } from "@/lib/errors";
import { avatar, formatDate } from "@/lib/format";
import { renderMarkdown } from "@/lib/markdown";
import { deleteArticleAction, toggleFavoriteAction } from "@/app/actions";
import { AuthorInfo } from "@/components/article-meta";
import { FollowButton } from "@/components/follow-button";
import { CommentForm } from "@/components/comment-form";
import { DeleteComment } from "@/components/delete-comment";

function ArticleActions({ article, user }: { article: ArticleDto; user: SessionUser | null }) {
  const own = user?.username === article.author.username;
  return (
    <div className="article-meta">
      <AuthorInfo author={article.author} createdAt={article.createdAt} />
      {own ? (
        <>
          <Link className="btn btn-sm btn-outline-secondary" href={`/editor/${article.slug}`}>
            <i className="ion-edit"></i> Edit Article
          </Link>
          &nbsp;&nbsp;
          <form action={deleteArticleAction.bind(null, article.slug)} style={{ display: "inline" }}>
            <button className="btn btn-sm btn-outline-danger" type="submit">
              <i className="ion-trash-a"></i> Delete Article
            </button>
          </form>
        </>
      ) : (
        <>
          <FollowButton username={article.author.username} following={article.author.following} />
          &nbsp;&nbsp;
          <form action={toggleFavoriteAction.bind(null, article.slug, article.favorited)} style={{ display: "inline" }}>
            <button
              className={`btn btn-sm ${article.favorited ? "btn-primary" : "btn-outline-primary"}`}
              type="submit"
            >
              <i className="ion-heart"></i>
              &nbsp; {article.favorited ? "Unfavorite" : "Favorite"} Article{" "}
              <span className="counter">({article.favoritesCount})</span>
            </button>
          </form>
        </>
      )}
    </div>
  );
}

export default async function ArticlePage({ params }: PageProps<"/article/[slug]">) {
  const { slug } = await params;
  const user = await getSessionUser();
  const viewerId = user?.id ?? null;
  let article: ArticleDto;
  try {
    article = await getArticle(slug, viewerId);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }
  const comments = await listComments(slug, viewerId);

  return (
    <div className="article-page">
      <div className="banner">
        <div className="container">
          <h1>{article.title}</h1>
          <ArticleActions article={article} user={user} />
        </div>
      </div>

      <div className="container page">
        <div className="row article-content">
          <div className="col-md-12">
            <div dangerouslySetInnerHTML={{ __html: renderMarkdown(article.body) }} />
            <ul className="tag-list">
              {article.tagList.map((tag) => (
                <li key={tag} className="tag-default tag-pill tag-outline">
                  {tag}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <hr />

        <div className="article-actions">
          <ArticleActions article={article} user={user} />
        </div>

        <div className="row">
          <div className="col-xs-12 col-md-8 offset-md-2">
            {user ? (
              <CommentForm slug={article.slug} image={avatar(user.image)} />
            ) : (
              <p>
                <Link href="/register">Sign up</Link> or sign in to add comments on this article.
              </p>
            )}

            {comments.map((comment) => (
              <div className="card" key={comment.id}>
                <div className="card-block">
                  <p className="card-text">{comment.body}</p>
                </div>
                <div className="card-footer">
                  <Link href={`/profile/${encodeURIComponent(comment.author.username)}`} className="comment-author">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={avatar(comment.author.image)} className="comment-author-img" alt="" />
                  </Link>
                  &nbsp;
                  <Link href={`/profile/${encodeURIComponent(comment.author.username)}`} className="comment-author">
                    {comment.author.username}
                  </Link>
                  <span className="date-posted">{formatDate(comment.createdAt)}</span>
                  {user?.username === comment.author.username && (
                    <DeleteComment slug={article.slug} id={comment.id} />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

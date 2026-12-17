import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import { deleteArticleAction, deleteCommentAction } from "@/app/actions";
import { BookmarkButton, FavoriteButton, FollowButton } from "@/components/Buttons";
import { CommentForm } from "@/components/CommentForm";
import { getArticle, isBookmarked, listComments, type ArticleDto } from "@/lib/articles";
import { ApiError } from "@/lib/errors";
import { avatar, formatDate } from "@/lib/format";
import { getViewer } from "@/lib/session";
import type { UserRecord } from "@/lib/users";

function ArticleMeta({ article, viewer }: { article: ArticleDto; viewer: UserRecord | null }) {
  const author = article.author;
  const own = viewer?.username === author.username;
  return (
    <div className="article-meta">
      <Link href={`/profile/${author.username}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={avatar(author.image)} alt="" />
      </Link>
      <div className="info">
        <Link href={`/profile/${author.username}`} className="author">
          {author.username}
        </Link>
        <span className="date">{formatDate(article.createdAt)}</span>
      </div>
      {own ? (
        <>
          <Link className="btn btn-sm btn-outline-secondary" href={`/editor/${article.slug}`}>
            <i className="ion-edit"></i> Edit Article
          </Link>{" "}
          <form action={deleteArticleAction} style={{ display: "inline" }}>
            <input type="hidden" name="slug" value={article.slug} />
            <button className="btn btn-sm btn-outline-danger" type="submit">
              <i className="ion-trash-a"></i> Delete Article
            </button>
          </form>
        </>
      ) : (
        <>
          <FollowButton profile={author} />
          &nbsp;&nbsp;
          <FavoriteButton article={article} label />
        </>
      )}
    </div>
  );
}

export default async function ArticlePage({ params }: PageProps<"/article/[slug]">) {
  const slug = decodeURIComponent((await params).slug);
  const viewer = await getViewer();
  const viewerId = viewer?.id ?? null;
  const [article, comments, bookmarked] = await Promise.all([
    getArticle(slug, viewerId),
    listComments(slug, viewerId),
    viewer ? isBookmarked(slug, viewer.id) : false,
  ]).catch(
    (e) => {
      if (e instanceof ApiError && e.status === 404) notFound();
      throw e;
    },
  );

  return (
    <div className="article-page">
      <div className="banner">
        <div className="container">
          <h1>{article.title}</h1>
          <ArticleMeta article={article} viewer={viewer} />
          {viewer && <BookmarkButton slug={article.slug} bookmarked={bookmarked} />}
        </div>
      </div>

      <div className="container page">
        <div className="row article-content">
          <div className="col-md-12">
            <Markdown skipHtml>{article.body}</Markdown>
            {article.tagList.length > 0 && (
              <ul className="tag-list">
                {article.tagList.map((tag) => (
                  <li key={tag} className="tag-default tag-pill tag-outline">
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <hr />

        <div className="article-actions">
          <ArticleMeta article={article} viewer={viewer} />
        </div>

        <div className="row">
          <div className="col-xs-12 col-md-8 offset-md-2">
            {viewer ? (
              <CommentForm slug={article.slug} image={viewer.image} />
            ) : (
              <p>
                <Link href={`/login?next=/article/${article.slug}`}>Sign in</Link> or{" "}
                <Link href={`/register?next=/article/${article.slug}`}>sign up</Link> to add comments on this article.
              </p>
            )}

            {comments.map((comment) => (
              <div className="card" key={comment.id}>
                <div className="card-block">
                  <p className="card-text">{comment.body}</p>
                </div>
                <div className="card-footer">
                  <Link href={`/profile/${comment.author.username}`} className="comment-author">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={avatar(comment.author.image)} className="comment-author-img" alt="" />
                  </Link>
                  &nbsp;
                  <Link href={`/profile/${comment.author.username}`} className="comment-author">
                    {comment.author.username}
                  </Link>
                  <span className="date-posted">{formatDate(comment.createdAt)}</span>
                  {viewer?.username === comment.author.username && (
                    <span className="mod-options">
                      <form action={deleteCommentAction} style={{ display: "inline" }}>
                        <input type="hidden" name="slug" value={article.slug} />
                        <input type="hidden" name="id" value={comment.id} />
                        <button
                          type="submit"
                          aria-label="Delete comment"
                          style={{ border: 0, background: "none", padding: 0, color: "inherit", cursor: "pointer" }}
                        >
                          <i className="ion-trash-a"></i>
                        </button>
                      </form>
                    </span>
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

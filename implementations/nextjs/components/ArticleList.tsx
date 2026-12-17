import Link from "next/link";
import type { ArticleList as List } from "@/lib/articles";
import { PAGE_SIZE, avatar, formatDate } from "@/lib/format";
import { FavoriteButton } from "./Buttons";

/** A feed of article previews with its pagination. `pageHref(n)` builds the link to page n. */
export function ArticleList({
  list,
  page,
  pageHref,
  empty,
  emptyClassName = "empty-feed-message",
}: {
  list: List;
  page: number;
  pageHref: (page: number) => string;
  empty?: React.ReactNode;
  emptyClassName?: string;
}) {
  if (list.articles.length === 0) {
    return (
      <div className={emptyClassName} style={{ padding: "1.5rem 0" }}>
        {empty ?? "No articles are here... yet."}
      </div>
    );
  }
  const pages = Math.ceil(list.articlesCount / PAGE_SIZE);
  return (
    <>
      {list.articles.map((article) => (
        <div className="article-preview" key={article.slug}>
          <div className="article-meta">
            <Link href={`/profile/${article.author.username}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatar(article.author.image)} alt="" />
            </Link>
            <div className="info">
              <Link href={`/profile/${article.author.username}`} className="author">
                {article.author.username}
              </Link>
              <span className="date">{formatDate(article.createdAt)}</span>
            </div>
            <FavoriteButton article={article} className="pull-xs-right" />
          </div>
          <Link href={`/article/${article.slug}`} className="preview-link">
            <h1>{article.title}</h1>
            <p>{article.description}</p>
            <span>Read more...</span>
            {article.tagList.length > 0 && (
              <ul className="tag-list">
                {article.tagList.map((tag) => (
                  <li key={tag} className="tag-default tag-pill tag-outline">
                    {tag}
                  </li>
                ))}
              </ul>
            )}
          </Link>
        </div>
      ))}
      {pages > 1 && (
        <nav>
          <ul className="pagination">
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <li key={n} className={`page-item${n === page ? " active" : ""}`}>
                <Link className="page-link" href={pageHref(n)}>
                  {n}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

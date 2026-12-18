import Link from "next/link";
import type { ArticleList as List, ArticlePreviewDto } from "@/lib/services/articles";
import { toggleFavoriteAction } from "@/app/actions";
import { PAGE_SIZE } from "@/lib/format";
import { AuthorInfo } from "./article-meta";

function ArticlePreview({ article }: { article: ArticlePreviewDto }) {
  return (
    <div className="article-preview">
      <div className="article-meta">
        <AuthorInfo author={article.author} createdAt={article.createdAt} />
        <form action={toggleFavoriteAction.bind(null, article.slug, article.favorited)} className="pull-xs-right">
          <button
            type="submit"
            className={`btn btn-sm ${article.favorited ? "btn-primary" : "btn-outline-primary"}`}
          >
            <i className="ion-heart"></i> {article.favoritesCount}
          </button>
        </form>
      </div>
      <Link href={`/article/${article.slug}`} className="preview-link">
        <h1>{article.title}</h1>
        <p>{article.description}</p>
        <span>Read more...</span>
        <ul className="tag-list">
          {article.tagList.map((tag) => (
            <li key={tag} className="tag-default tag-pill tag-outline">
              {tag}
            </li>
          ))}
        </ul>
      </Link>
    </div>
  );
}

export function ArticleList({
  list,
  page,
  pageHref,
  empty,
}: {
  list: List;
  page: number;
  pageHref: (page: number) => string;
  empty?: React.ReactNode;
}) {
  if (list.articles.length === 0) {
    return <div className="empty-feed-message">{empty ?? "No articles are here... yet."}</div>;
  }
  const pages = Math.ceil(list.articlesCount / PAGE_SIZE);
  return (
    <>
      {list.articles.map((article) => (
        <ArticlePreview key={article.slug} article={article} />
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

import Link from "next/link";
import { feedArticles, listArticles, listTags } from "@/lib/articles";
import { PAGE_SIZE } from "@/lib/format";
import { getViewer } from "@/lib/session";
import { redirect } from "next/navigation";
import { ArticleList } from "./ArticleList";

type Tab = { kind: "global" } | { kind: "following" } | { kind: "tag"; tag: string };

function pageHref(tab: Tab, n: number): string {
  if (tab.kind === "tag") return n > 1 ? `/tag/${encodeURIComponent(tab.tag)}?page=${n}` : `/tag/${encodeURIComponent(tab.tag)}`;
  if (tab.kind === "following") return n > 1 ? `/?feed=following&page=${n}` : "/?feed=following";
  return n > 1 ? `/?page=${n}` : "/";
}

/** The home page: banner, feed tabs (Your Feed, Global Feed, #tag), article list and popular tags. */
export async function HomeFeed({ tab, page }: { tab: Tab; page: number }) {
  const viewer = await getViewer();
  if (tab.kind === "following" && !viewer) redirect("/login");
  const offset = (page - 1) * PAGE_SIZE;
  const viewerId = viewer?.id ?? null;
  const [list, tags] = await Promise.all([
    tab.kind === "following"
      ? feedArticles(viewer!.id, PAGE_SIZE, offset)
      : listArticles({ tag: tab.kind === "tag" ? tab.tag : undefined, limit: PAGE_SIZE, offset }, viewerId),
    listTags(),
  ]);

  return (
    <div className="home-page">
      <div className="banner">
        <div className="container">
          <h1 className="logo-font">conduit</h1>
          <p>A place to share your knowledge.</p>
        </div>
      </div>
      <div className="container page">
        <div className="row">
          <div className="col-md-9">
            <div className="feed-toggle">
              <ul className="nav nav-pills outline-active">
                {viewer && (
                  <li className="nav-item">
                    <Link className={`nav-link${tab.kind === "following" ? " active" : ""}`} href="/?feed=following">
                      Your Feed
                    </Link>
                  </li>
                )}
                <li className="nav-item">
                  <Link className={`nav-link${tab.kind === "global" ? " active" : ""}`} href="/">
                    Global Feed
                  </Link>
                </li>
                {tab.kind === "tag" && (
                  <li className="nav-item">
                    <Link className="nav-link active" href={`/tag/${encodeURIComponent(tab.tag)}`}>
                      <i className="ion-pound"></i> {tab.tag}
                    </Link>
                  </li>
                )}
              </ul>
            </div>
            <ArticleList
              list={list}
              page={page}
              pageHref={(n) => pageHref(tab, n)}
              empty={
                tab.kind === "following" ? (
                  <>
                    Your feed is empty. Follow some authors, or browse the <Link href="/">Global Feed</Link>.
                  </>
                ) : undefined
              }
            />
          </div>
          <div className="col-md-3">
            <div className="sidebar">
              <p>Popular Tags</p>
              <div className="tag-list">
                {tags.map((tag) => (
                  <Link key={tag} href={`/tag/${encodeURIComponent(tag)}`} className="tag-pill tag-default">
                    {tag}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

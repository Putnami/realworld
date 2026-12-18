import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { feedArticles, listArticles } from "@/lib/services/articles";
import { PAGE_SIZE } from "@/lib/format";
import { ArticleList } from "./article-list";
import { TagSidebar } from "./tag-sidebar";

type Tab = { kind: "global" } | { kind: "following" } | { kind: "tag"; tag: string };

/** The home page body, shared by `/` and `/tag/[tag]`. */
export async function HomeFeed({ tab, page }: { tab: Tab; page: number }) {
  const user = await getSessionUser();
  if (tab.kind === "following" && !user) redirect("/login");

  const window = { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
  const viewerId = user?.id ?? null;
  const list =
    tab.kind === "following"
      ? await feedArticles(window, user!.id)
      : await listArticles({ ...window, tag: tab.kind === "tag" ? tab.tag : undefined }, viewerId);

  const pageHref = (n: number) => {
    if (tab.kind === "following") return n === 1 ? "/?feed=following" : `/?feed=following&page=${n}`;
    const base = tab.kind === "tag" ? `/tag/${encodeURIComponent(tab.tag)}` : "/";
    return n === 1 ? base : `${base}?page=${n}`;
  };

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
                {user && (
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
              pageHref={pageHref}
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
            <TagSidebar />
          </div>
        </div>
      </div>
    </div>
  );
}

import { redirect } from "next/navigation";
import { ArticleList } from "@/components/ArticleList";
import { listBookmarks } from "@/lib/articles";
import { PAGE_SIZE, pageNumber } from "@/lib/format";
import { getViewer } from "@/lib/session";

export const metadata = { title: "Bookmarks — Conduit" };

export default async function BookmarksPage({ searchParams }: PageProps<"/bookmarks">) {
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const page = pageNumber((await searchParams).page);
  const list = await listBookmarks(viewer.id, PAGE_SIZE, (page - 1) * PAGE_SIZE);
  return (
    <div className="home-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-9">
            <div className="feed-toggle">
              <ul className="nav nav-pills outline-active">
                <li className="nav-item">
                  <span className="nav-link active">Your Bookmarks</span>
                </li>
              </ul>
            </div>
            <ArticleList
              list={list}
              page={page}
              pageHref={(n) => (n > 1 ? `/bookmarks?page=${n}` : "/bookmarks")}
              empty="No bookmarks yet."
              emptyClassName="article-preview"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

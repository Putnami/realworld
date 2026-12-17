import Link from "next/link";
import { notFound } from "next/navigation";
import { listArticles } from "@/lib/articles";
import { ApiError } from "@/lib/errors";
import { PAGE_SIZE, avatar } from "@/lib/format";
import { getViewer } from "@/lib/session";
import { getProfile } from "@/lib/users";
import { ArticleList } from "./ArticleList";
import { FollowButton } from "./Buttons";

export async function ProfileView({
  username,
  tab,
  page,
}: {
  username: string;
  tab: "articles" | "favorites";
  page: number;
}) {
  const viewer = await getViewer();
  const viewerId = viewer?.id ?? null;
  const profile = await getProfile(username, viewerId).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const list = await listArticles(
    {
      ...(tab === "articles" ? { author: username } : { favorited: username }),
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    },
    viewerId,
  );
  const base = `/profile/${encodeURIComponent(username)}`;
  const tabBase = tab === "articles" ? base : `${base}/favorites`;

  return (
    <div className="profile-page">
      <div className="user-info">
        <div className="container">
          <div className="row">
            <div className="col-xs-12 col-md-10 offset-md-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatar(profile.image)} className="user-img" alt="" />
              <h4>{profile.username}</h4>
              <p>{profile.bio ?? ""}</p>
              {viewer?.username === profile.username ? (
                <Link className="btn btn-sm btn-outline-secondary action-btn" href="/settings">
                  <i className="ion-gear-a"></i>
                  &nbsp; Edit Profile Settings
                </Link>
              ) : (
                <FollowButton profile={profile} className="action-btn" />
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="container">
        <div className="row">
          <div className="col-xs-12 col-md-10 offset-md-1">
            <div className="articles-toggle">
              <ul className="nav nav-pills outline-active">
                <li className="nav-item">
                  <Link className={`nav-link${tab === "articles" ? " active" : ""}`} href={base}>
                    My Articles
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className={`nav-link${tab === "favorites" ? " active" : ""}`} href={`${base}/favorites`}>
                    Favorited Articles
                  </Link>
                </li>
              </ul>
            </div>
            <ArticleList list={list} page={page} pageHref={(n) => (n > 1 ? `${tabBase}?page=${n}` : tabBase)} />
          </div>
        </div>
      </div>
    </div>
  );
}

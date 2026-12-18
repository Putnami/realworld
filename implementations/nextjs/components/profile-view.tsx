import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { getProfile, type ProfileDto } from "@/lib/services/profiles";
import { listArticles } from "@/lib/services/articles";
import { AppError } from "@/lib/errors";
import { avatar, PAGE_SIZE } from "@/lib/format";
import { ArticleList } from "./article-list";
import { FollowButton } from "./follow-button";

/** Profile page body, shared by `/profile/[username]` and its favorites tab. */
export async function ProfileView({ username, tab, page }: { username: string; tab: "authored" | "favorited"; page: number }) {
  const user = await getSessionUser();
  const viewerId = user?.id ?? null;
  let profile: ProfileDto;
  try {
    profile = await getProfile(username, viewerId);
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }
  const window = { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE };
  const list = await listArticles(
    tab === "authored" ? { ...window, author: profile.username } : { ...window, favorited: profile.username },
    viewerId,
  );
  const base = `/profile/${encodeURIComponent(profile.username)}`;
  const tabHref = tab === "authored" ? base : `${base}/favorites`;
  const own = user?.username === profile.username;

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
              {own ? (
                <Link className="btn btn-sm btn-outline-secondary action-btn" href="/settings">
                  <i className="ion-gear-a"></i>
                  &nbsp; Edit Profile Settings
                </Link>
              ) : (
                <FollowButton username={profile.username} following={profile.following} className="action-btn" />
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
                  <Link className={`nav-link${tab === "authored" ? " active" : ""}`} href={base}>
                    My Articles
                  </Link>
                </li>
                <li className="nav-item">
                  <Link className={`nav-link${tab === "favorited" ? " active" : ""}`} href={`${base}/favorites`}>
                    Favorited Articles
                  </Link>
                </li>
              </ul>
            </div>
            <ArticleList list={list} page={page} pageHref={(n) => (n === 1 ? tabHref : `${tabHref}?page=${n}`)} />
          </div>
        </div>
      </div>
    </div>
  );
}

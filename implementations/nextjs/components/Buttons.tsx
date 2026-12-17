import { bookmarkAction, favoriteAction, followAction } from "@/app/actions";
import type { ArticlePreviewDto } from "@/lib/articles";
import type { ProfileDto } from "@/lib/users";

/** Favorite toggle. `label` adds the text used on the article page ("Favorite Article"). */
export function FavoriteButton({
  article,
  label,
  className = "",
}: {
  article: Pick<ArticlePreviewDto, "slug" | "favorited" | "favoritesCount">;
  label?: boolean;
  className?: string;
}) {
  const style = article.favorited ? "btn-primary" : "btn-outline-primary";
  return (
    <form action={favoriteAction} className={className} style={{ display: "inline" }}>
      <input type="hidden" name="slug" value={article.slug} />
      <input type="hidden" name="favorite" value={String(!article.favorited)} />
      <button type="submit" className={`btn btn-sm ${style}`}>
        <i className="ion-heart"></i>
        {label ? (
          <>
            &nbsp; {article.favorited ? "Unfavorite" : "Favorite"} Article{" "}
            <span className="counter">({article.favoritesCount})</span>
          </>
        ) : (
          <> {article.favoritesCount}</>
        )}
      </button>
    </form>
  );
}

export function FollowButton({ profile, className = "" }: { profile: ProfileDto; className?: string }) {
  return (
    <form action={followAction} style={{ display: "inline" }}>
      <input type="hidden" name="username" value={profile.username} />
      <input type="hidden" name="follow" value={String(!profile.following)} />
      <button
        type="submit"
        className={`btn btn-sm ${profile.following ? "btn-secondary" : "btn-outline-secondary"} ${className}`}
      >
        <i className="ion-plus-round"></i>
        &nbsp; {profile.following ? "Unfollow" : "Follow"} {profile.username}
      </button>
    </form>
  );
}

/** Private bookmark toggle, shown to signed-in users on the article page only. */
export function BookmarkButton({ slug, bookmarked }: { slug: string; bookmarked: boolean }) {
  return (
    <form action={bookmarkAction} style={{ display: "inline" }}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="bookmark" value={String(!bookmarked)} />
      <button
        type="submit"
        data-testid="bookmark-button"
        className={`btn btn-sm ${bookmarked ? "btn-secondary" : "btn-outline-secondary"}`}
      >
        {bookmarked ? "Unbookmark" : "Bookmark"}
      </button>
    </form>
  );
}

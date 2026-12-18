import { toggleFollowAction } from "@/app/actions";

export function FollowButton({ username, following, className = "" }: { username: string; following: boolean; className?: string }) {
  return (
    <form action={toggleFollowAction.bind(null, username, following)} style={{ display: "inline" }}>
      <button
        type="submit"
        className={`btn btn-sm ${following ? "btn-secondary" : "btn-outline-secondary"} ${className}`.trim()}
      >
        <i className="ion-plus-round"></i>
        &nbsp; {following ? "Unfollow" : "Follow"} {username}
      </button>
    </form>
  );
}

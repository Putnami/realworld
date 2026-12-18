import { deleteCommentAction } from "@/app/actions";

/** A plain form, so deleting works before hydration too. */
export function DeleteComment({ slug, id }: { slug: string; id: number }) {
  return (
    <span className="mod-options">
      <form action={deleteCommentAction.bind(null, slug, id)} style={{ display: "inline" }}>
        <button
          type="submit"
          aria-label="Delete comment"
          style={{ background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer" }}
        >
          <i className="ion-trash-a"></i>
        </button>
      </form>
    </span>
  );
}

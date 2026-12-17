"use client";

import { useActionState } from "react";
import { addCommentAction, type FormState } from "@/app/actions";
import { avatar } from "@/lib/format";
import { ErrorList } from "./ErrorList";

export function CommentForm({ slug, image }: { slug: string; image: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(addCommentAction, { errors: [] });
  return (
    <>
      <ErrorList errors={state.errors} />
      <form className="card comment-form" action={action}>
        <input type="hidden" name="slug" value={slug} />
        <div className="card-block">
          <textarea className="form-control" name="body" placeholder="Write a comment..." rows={3}></textarea>
        </div>
        <div className="card-footer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={avatar(image)} className="comment-author-img" alt="" />
          <button className="btn btn-sm btn-primary" type="submit" disabled={pending}>
            Post Comment
          </button>
        </div>
      </form>
    </>
  );
}

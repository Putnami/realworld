import type { NextRequest } from "next/server";
import { api, noContent, requireUser } from "@/lib/api";
import { deleteComment } from "@/lib/articles";

export function DELETE(request: NextRequest, ctx: RouteContext<"/api/articles/[slug]/comments/[id]">) {
  return api(async () => {
    const { user } = await requireUser(request);
    const { slug, id } = await ctx.params;
    await deleteComment(slug, id, user.id);
    return noContent();
  });
}

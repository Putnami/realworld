import { handle, noContent, requireUserId } from "@/lib/api";
import { deleteComment } from "@/lib/services/comments";

export async function DELETE(request: Request, ctx: RouteContext<"/api/articles/[slug]/comments/[id]">) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const { slug, id } = await ctx.params;
    await deleteComment(slug, /^\d+$/.test(id) ? Number(id) : NaN, userId);
    return noContent();
  });
}

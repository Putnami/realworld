import { handle, json, requireUserId } from "@/lib/api";
import { favorite, unfavorite } from "@/lib/services/articles";

type Ctx = RouteContext<"/api/articles/[slug]/favorite">;

export async function POST(request: Request, ctx: Ctx) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const { slug } = await ctx.params;
    return json({ article: await favorite(slug, userId) });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const { slug } = await ctx.params;
    return json({ article: await unfavorite(slug, userId) });
  });
}

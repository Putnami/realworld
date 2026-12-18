import { handle, json, noContent, optionalUserId, readBody, requireUserId } from "@/lib/api";
import { envelope } from "@/lib/validation";
import { deleteArticle, getArticle, updateArticle } from "@/lib/services/articles";

type Ctx = RouteContext<"/api/articles/[slug]">;

export async function GET(request: Request, ctx: Ctx) {
  return handle(async () => {
    const { slug } = await ctx.params;
    return json({ article: await getArticle(slug, await optionalUserId(request)) });
  });
}

export async function PUT(request: Request, ctx: Ctx) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const { slug } = await ctx.params;
    const article = await updateArticle(slug, envelope(await readBody(request), "article"), userId);
    return json({ article });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const { slug } = await ctx.params;
    await deleteArticle(slug, userId);
    return noContent();
  });
}

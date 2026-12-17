import type { NextRequest } from "next/server";
import { api, json, noContent, optionalUser, readJson, requireUser } from "@/lib/api";
import { deleteArticle, getArticle, updateArticle } from "@/lib/articles";

type Ctx = RouteContext<"/api/articles/[slug]">;

export function GET(request: NextRequest, ctx: Ctx) {
  return api(async () => {
    const auth = await optionalUser(request);
    const { slug } = await ctx.params;
    return json({ article: await getArticle(slug, auth?.user.id ?? null) });
  });
}

export function PUT(request: NextRequest, ctx: Ctx) {
  return api(async () => {
    const { user } = await requireUser(request);
    const { slug } = await ctx.params;
    return json({ article: await updateArticle(slug, user.id, await readJson(request)) });
  });
}

export function DELETE(request: NextRequest, ctx: Ctx) {
  return api(async () => {
    const { user } = await requireUser(request);
    const { slug } = await ctx.params;
    await deleteArticle(slug, user.id);
    return noContent();
  });
}

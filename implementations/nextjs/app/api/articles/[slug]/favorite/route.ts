import type { NextRequest } from "next/server";
import { api, json, requireUser } from "@/lib/api";
import { setFavorite } from "@/lib/articles";

type Ctx = RouteContext<"/api/articles/[slug]/favorite">;

function favorite(request: NextRequest, ctx: Ctx, value: boolean) {
  return api(async () => {
    const { user } = await requireUser(request);
    const { slug } = await ctx.params;
    return json({ article: await setFavorite(slug, user.id, value) });
  });
}

export const POST = (request: NextRequest, ctx: Ctx) => favorite(request, ctx, true);
export const DELETE = (request: NextRequest, ctx: Ctx) => favorite(request, ctx, false);

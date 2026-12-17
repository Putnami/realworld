import type { NextRequest } from "next/server";
import { api, json, noContent, requireUser } from "@/lib/api";
import { addBookmark, removeBookmark } from "@/lib/articles";

type Ctx = RouteContext<"/api/articles/[slug]/bookmark">;

export function POST(request: NextRequest, ctx: Ctx) {
  return api(async () => {
    const { user } = await requireUser(request);
    const { slug } = await ctx.params;
    return json({ bookmark: await addBookmark(slug, user.id) });
  });
}

export function DELETE(request: NextRequest, ctx: Ctx) {
  return api(async () => {
    const { user } = await requireUser(request);
    const { slug } = await ctx.params;
    await removeBookmark(slug, user.id);
    return noContent();
  });
}

import type { NextRequest } from "next/server";
import { api, json, optionalUser, readJson, requireUser } from "@/lib/api";
import { addComment, listComments } from "@/lib/articles";

type Ctx = RouteContext<"/api/articles/[slug]/comments">;

export function GET(request: NextRequest, ctx: Ctx) {
  return api(async () => {
    const auth = await optionalUser(request);
    const { slug } = await ctx.params;
    return json({ comments: await listComments(slug, auth?.user.id ?? null) });
  });
}

export function POST(request: NextRequest, ctx: Ctx) {
  return api(async () => {
    const { user } = await requireUser(request);
    const { slug } = await ctx.params;
    return json({ comment: await addComment(slug, user.id, await readJson(request)) }, 201);
  });
}

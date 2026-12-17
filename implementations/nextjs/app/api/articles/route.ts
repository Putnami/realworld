import type { NextRequest } from "next/server";
import { api, json, optionalUser, readJson, requireUser } from "@/lib/api";
import { createArticle, listArticles } from "@/lib/articles";
import { intParam } from "@/lib/validation";

export function GET(request: NextRequest) {
  return api(async () => {
    const auth = await optionalUser(request);
    const q = request.nextUrl.searchParams;
    const filters = {
      tag: q.get("tag") ?? undefined,
      author: q.get("author") ?? undefined,
      favorited: q.get("favorited") ?? undefined,
      limit: intParam(q.get("limit"), 20, 1, 100),
      offset: intParam(q.get("offset"), 0, 0, Number.MAX_SAFE_INTEGER),
    };
    return json(await listArticles(filters, auth?.user.id ?? null));
  });
}

export function POST(request: NextRequest) {
  return api(async () => {
    const { user } = await requireUser(request);
    return json({ article: await createArticle(user.id, await readJson(request)) }, 201);
  });
}

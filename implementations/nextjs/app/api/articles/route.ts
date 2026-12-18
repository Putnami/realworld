import { handle, intParam, json, optionalUserId, readBody, requireUserId } from "@/lib/api";
import { envelope } from "@/lib/validation";
import { createArticle, listArticles } from "@/lib/services/articles";

export async function GET(request: Request) {
  return handle(async () => {
    const q = new URL(request.url).searchParams;
    const viewerId = await optionalUserId(request);
    const result = await listArticles(
      {
        tag: q.get("tag") ?? undefined,
        author: q.get("author") ?? undefined,
        favorited: q.get("favorited") ?? undefined,
        limit: intParam(q.get("limit")),
        offset: intParam(q.get("offset")),
      },
      viewerId,
    );
    return json(result);
  });
}

export async function POST(request: Request) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const article = await createArticle(envelope(await readBody(request), "article"), userId);
    return json({ article }, 201);
  });
}

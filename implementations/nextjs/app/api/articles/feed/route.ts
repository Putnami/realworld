import { handle, intParam, json, requireUserId } from "@/lib/api";
import { feedArticles } from "@/lib/services/articles";

export async function GET(request: Request) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const q = new URL(request.url).searchParams;
    return json(await feedArticles({ limit: intParam(q.get("limit")), offset: intParam(q.get("offset")) }, userId));
  });
}

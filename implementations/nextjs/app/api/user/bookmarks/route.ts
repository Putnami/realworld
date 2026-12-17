import type { NextRequest } from "next/server";
import { api, json, requireUser } from "@/lib/api";
import { listBookmarks } from "@/lib/articles";
import { intParam } from "@/lib/validation";

export function GET(request: NextRequest) {
  return api(async () => {
    const { user } = await requireUser(request);
    const q = request.nextUrl.searchParams;
    const limit = intParam(q.get("limit"), 20, 1, 100);
    const offset = intParam(q.get("offset"), 0, 0, Number.MAX_SAFE_INTEGER);
    return json(await listBookmarks(user.id, limit, offset));
  });
}

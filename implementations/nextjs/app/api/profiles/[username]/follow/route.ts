import type { NextRequest } from "next/server";
import { api, json, requireUser } from "@/lib/api";
import { setFollowing } from "@/lib/users";

function follow(request: NextRequest, ctx: RouteContext<"/api/profiles/[username]/follow">, value: boolean) {
  return api(async () => {
    const { user } = await requireUser(request);
    const { username } = await ctx.params;
    return json({ profile: await setFollowing(username, user.id, value) });
  });
}

export const POST = (request: NextRequest, ctx: RouteContext<"/api/profiles/[username]/follow">) =>
  follow(request, ctx, true);
export const DELETE = (request: NextRequest, ctx: RouteContext<"/api/profiles/[username]/follow">) =>
  follow(request, ctx, false);

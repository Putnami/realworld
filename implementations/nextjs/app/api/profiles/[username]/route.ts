import type { NextRequest } from "next/server";
import { api, json, optionalUser } from "@/lib/api";
import { getProfile } from "@/lib/users";

export function GET(request: NextRequest, ctx: RouteContext<"/api/profiles/[username]">) {
  return api(async () => {
    const { username } = await ctx.params;
    const auth = await optionalUser(request);
    return json({ profile: await getProfile(username, auth?.user.id ?? null) });
  });
}

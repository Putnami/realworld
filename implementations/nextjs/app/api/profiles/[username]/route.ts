import { handle, json, optionalUserId } from "@/lib/api";
import { getProfile } from "@/lib/services/profiles";

export async function GET(request: Request, ctx: RouteContext<"/api/profiles/[username]">) {
  return handle(async () => {
    const { username } = await ctx.params;
    return json({ profile: await getProfile(username, await optionalUserId(request)) });
  });
}

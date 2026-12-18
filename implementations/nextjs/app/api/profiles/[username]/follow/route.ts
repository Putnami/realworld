import { handle, json, requireUserId } from "@/lib/api";
import { follow, unfollow } from "@/lib/services/profiles";

export async function POST(request: Request, ctx: RouteContext<"/api/profiles/[username]/follow">) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const { username } = await ctx.params;
    return json({ profile: await follow(username, userId) });
  });
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/profiles/[username]/follow">) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const { username } = await ctx.params;
    return json({ profile: await unfollow(username, userId) });
  });
}

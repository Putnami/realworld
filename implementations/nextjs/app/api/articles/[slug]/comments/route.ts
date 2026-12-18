import { handle, json, optionalUserId, readBody, requireUserId } from "@/lib/api";
import { envelope } from "@/lib/validation";
import { addComment, listComments } from "@/lib/services/comments";

type Ctx = RouteContext<"/api/articles/[slug]/comments">;

export async function GET(request: Request, ctx: Ctx) {
  return handle(async () => {
    const { slug } = await ctx.params;
    return json({ comments: await listComments(slug, await optionalUserId(request)) });
  });
}

export async function POST(request: Request, ctx: Ctx) {
  return handle(async () => {
    const userId = await requireUserId(request);
    const { slug } = await ctx.params;
    const comment = await addComment(slug, envelope(await readBody(request), "comment"), userId);
    return json({ comment }, 201);
  });
}

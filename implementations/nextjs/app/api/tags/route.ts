import { connection } from "next/server";
import { handle, json } from "@/lib/api";
import { listTags } from "@/lib/services/tags";

export async function GET() {
  // Tags change with every article write: never prerender this handler.
  await connection();
  return handle(async () => json({ tags: await listTags() }));
}

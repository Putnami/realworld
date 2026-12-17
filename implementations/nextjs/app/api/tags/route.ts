import { connection } from "next/server";
import { api, json } from "@/lib/api";
import { listTags } from "@/lib/articles";

export function GET() {
  return api(async () => {
    // Tags change with every article: render at request time, never at build time.
    await connection();
    return json({ tags: await listTags() });
  });
}

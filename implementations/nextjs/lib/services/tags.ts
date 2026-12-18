import "server-only";
import { prisma } from "../db";

/** Tags used by at least one article, most recently used first. */
export async function listTags(limit?: number): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ name: string }[]>`
    SELECT t."name"
    FROM "Tag" t
    JOIN "ArticleTag" at ON at."tagId" = t."id"
    JOIN "Article" a ON a."id" = at."articleId"
    GROUP BY t."id", t."name"
    ORDER BY MAX(a."createdAt") DESC, t."name" ASC
    LIMIT ${limit ?? 1_000_000}
  `;
  return rows.map((r) => r.name);
}

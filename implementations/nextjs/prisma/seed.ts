// Demo data expected by the E2E suite in `ssr` mode: the user `johndoe` with a few
// articles, plus a second author so that feeds show more than one author.
// Idempotent: users are upserted, articles are only created when missing.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { hashPassword } from "../lib/password";

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL ?? "postgresql://postgres@localhost:5432/conduit",
  }),
});

const users = [
  { username: "johndoe", email: "johndoe@example.com", bio: "Demo author of Conduit." },
  { username: "janedoe", email: "janedoe@example.com", bio: null },
];

const articles = [
  {
    slug: "welcome-to-conduit",
    author: "johndoe",
    title: "Welcome to Conduit",
    description: "What this demo is about",
    body: "Conduit is a **Medium clone** used to compare frameworks.\n\nEvery implementation shares the same API and the same templates.",
    tagList: ["welcome", "realworld"],
  },
  {
    slug: "how-to-write-markdown",
    author: "janedoe",
    title: "How to write Markdown",
    description: "A short primer",
    body: "Use `#` for headings, `*` for lists and backticks for code.",
    tagList: ["markdown"],
  },
  {
    slug: "server-rendering-explained",
    author: "johndoe",
    title: "Server rendering explained",
    description: "Why render on the server?",
    body: "Server rendering sends ready HTML to the browser, then hydrates it.",
    tagList: ["realworld", "rendering"],
  },
  {
    slug: "a-tour-of-postgresql",
    author: "janedoe",
    title: "A tour of PostgreSQL",
    description: "Arrays, indexes and migrations",
    body: "PostgreSQL stores this demo's articles, comments and follows.",
    tagList: ["postgresql"],
  },
  {
    slug: "testing-with-playwright",
    author: "johndoe",
    title: "Testing with Playwright",
    description: "End-to-end tests for every implementation",
    body: "The shared suite drives a real browser against each implementation.",
    tagList: ["realworld", "testing"],
  },
];

async function main() {
  const ids = new Map<string, number>();
  for (const u of users) {
    const user = await prisma.user.upsert({
      where: { username: u.username },
      create: { ...u, passwordHash: await hashPassword("password123") },
      update: {},
    });
    ids.set(u.username, user.id);
  }

  const base = Date.UTC(2026, 0, 1);
  for (const [i, a] of articles.entries()) {
    const at = new Date(base + i * 24 * 3600 * 1000);
    await prisma.article.upsert({
      where: { slug: a.slug },
      create: {
        slug: a.slug,
        title: a.title,
        description: a.description,
        body: a.body,
        tagList: a.tagList,
        authorId: ids.get(a.author)!,
        createdAt: at,
        updatedAt: at,
      },
      update: {},
    });
  }

  const welcome = await prisma.article.findUniqueOrThrow({ where: { slug: "welcome-to-conduit" } });
  if ((await prisma.comment.count({ where: { articleId: welcome.id } })) === 0) {
    await prisma.comment.create({
      data: { body: "Great introduction, thanks!", articleId: welcome.id, authorId: ids.get("janedoe")! },
    });
  }
}

main()
  .then(() => console.log("Seeded johndoe and janedoe with demo articles."))
  .finally(() => prisma.$disconnect());

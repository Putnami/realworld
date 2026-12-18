// Demo data expected by the E2E suite in `ssr` mode: the `johndoe` user with a few articles.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

type SeedArticle = { slug: string; title: string; description: string; body: string; tags: string[] };

const demo: { username: string; email: string; bio: string; articles: SeedArticle[] }[] = [
  {
    username: "johndoe",
    email: "john@example.com",
    bio: "I write about building web applications.",
    articles: [
      {
        slug: "welcome-to-conduit",
        title: "Welcome to Conduit",
        description: "What this demo application is about",
        body: "Conduit is a **Medium clone** built to compare frameworks.\n\n## Why\n\nBecause a real application shows more than a to-do list.",
        tags: ["welcome", "realworld"],
      },
      {
        slug: "how-to-train-your-dragon",
        title: "How to train your dragon",
        description: "Ever wonder how?",
        body: "It takes a Jacobian.\n\n- patience\n- practice\n- a dragon",
        tags: ["dragons", "training"],
      },
      {
        slug: "server-rendering-in-practice",
        title: "Server rendering in practice",
        description: "Notes on rendering pages on the server",
        body: "Rendering on the server keeps the browser bundle small and the first paint fast.",
        tags: ["ssr", "realworld"],
      },
    ],
  },
  {
    username: "janedoe",
    email: "jane@example.com",
    bio: "Reader and occasional writer.",
    articles: [
      {
        slug: "a-reading-list",
        title: "A reading list",
        description: "Books worth your time",
        body: "A short list of books about software design.",
        tags: ["books"],
      },
    ],
  },
];

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);
  for (const u of demo) {
    const user = await prisma.user.upsert({
      where: { username: u.username },
      create: { username: u.username, email: u.email, bio: u.bio, passwordHash },
      update: {},
    });
    for (const a of u.articles) {
      const exists = await prisma.article.findUnique({ where: { slug: a.slug } });
      if (exists) continue;
      const tags = await Promise.all(
        a.tags.map((name) => prisma.tag.upsert({ where: { name }, create: { name }, update: {} })),
      );
      await prisma.article.create({
        data: {
          slug: a.slug,
          title: a.title,
          description: a.description,
          body: a.body,
          authorId: user.id,
          tags: { create: tags.map((t, position) => ({ tagId: t.id, position })) },
        },
      });
    }
  }
  console.log("Seeded demo users: johndoe, janedoe (password: password123)");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

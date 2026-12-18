import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { getArticle } from "@/lib/services/articles";
import { AppError } from "@/lib/errors";
import { EditorForm } from "@/components/editor-form";

export default async function EditArticlePage({ params }: PageProps<"/editor/[slug]">) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { slug } = await params;
  const article = await getArticle(slug, user.id).catch((err) => {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  });
  if (article.author.username !== user.username) redirect(`/article/${slug}`);
  return (
    <EditorForm
      initial={{
        slug: article.slug,
        title: article.title,
        description: article.description,
        body: article.body,
        tagList: article.tagList,
      }}
    />
  );
}

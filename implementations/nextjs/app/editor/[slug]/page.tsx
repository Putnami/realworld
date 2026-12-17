import { notFound, redirect } from "next/navigation";
import { EditorPage } from "@/components/EditorPage";
import { getArticle } from "@/lib/articles";
import { ApiError } from "@/lib/errors";
import { getViewer } from "@/lib/session";

export const metadata = { title: "Edit article — Conduit" };

export default async function EditArticlePage({ params }: PageProps<"/editor/[slug]">) {
  const { slug } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect("/login");
  const article = await getArticle(decodeURIComponent(slug), viewer.id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  if (article.author.username !== viewer.username) redirect(`/article/${article.slug}`);
  return (
    <EditorPage
      article={{
        slug: article.slug,
        title: article.title,
        description: article.description,
        body: article.body,
        tagList: article.tagList,
      }}
    />
  );
}

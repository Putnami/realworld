import { page, Title, useActionData, useLoaderData } from '@putnami/web';
import type { FormFailure } from '../../../auth/session';
import { EditorForm } from '../../../components/EditorForm';
import type { Article } from '../../../lib/types';

export default page().render(function EditArticlePage() {
  const { article } = useLoaderData<{ article: Article }>();
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  const v = failed?.values;
  return (
    <>
      <Title>Edit article — Conduit</Title>
      <EditorForm
        key={article.slug}
        errors={failed?.errors}
        values={{
          title: v?.['title'] ?? article.title,
          description: v?.['description'] ?? article.description,
          body: v?.['body'] ?? article.body ?? '',
          tagList: v ? (JSON.parse(v['tags'] ?? '[]') as string[]) : article.tagList,
        }}
      />
    </>
  );
});

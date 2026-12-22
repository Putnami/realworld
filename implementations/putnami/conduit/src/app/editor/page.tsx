import { page, Title, useActionData } from '@putnami/web';
import type { FormFailure } from '../../auth/session';
import { EditorForm } from '../../components/EditorForm';

export default page().render(function NewArticlePage() {
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  const v = failed?.values;
  return (
    <>
      <Title>New article — Conduit</Title>
      <EditorForm
        errors={failed?.errors}
        values={{
          title: v?.['title'] ?? '',
          description: v?.['description'] ?? '',
          body: v?.['body'] ?? '',
          tagList: JSON.parse(v?.['tags'] ?? '[]') as string[],
        }}
      />
    </>
  );
});

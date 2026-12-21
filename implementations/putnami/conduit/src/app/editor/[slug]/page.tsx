import { page, Title, useActionData, useLoaderData } from '@putnami/web';
import { Editor, type EditorFailure, type EditorValues } from '../../../ui/editor';

export default page().render(function EditArticlePage() {
  const article = useLoaderData<EditorValues>();
  const result = useActionData<unknown, EditorFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <>
      <Title>Edit article — Conduit</Title>
      <Editor initial={failed?.values ?? article} errors={failed?.errors} />
    </>
  );
});

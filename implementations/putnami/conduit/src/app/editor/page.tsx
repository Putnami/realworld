import { page, Title, useActionData } from '@putnami/web';
import { Editor, type EditorFailure } from '../../ui/editor';

export default page().render(function NewArticlePage() {
  const result = useActionData<unknown, EditorFailure>();
  const failed = result && !result.ok ? result : undefined;
  return (
    <>
      <Title>New article — Conduit</Title>
      <Editor
        initial={failed?.values ?? { title: '', description: '', body: '', tagList: [] }}
        errors={failed?.errors}
      />
    </>
  );
});

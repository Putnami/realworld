import { page, Title, useActionData, useLoaderData } from '@putnami/web';
import { Editor, type EditorDraft } from '../../../components/Editor';
import type { EditorFailure } from '../../../server/editor';

export default page().render(function EditArticlePage() {
  const { draft } = useLoaderData<{ draft: EditorDraft }>();
  const result = useActionData<unknown, EditorFailure>();
  const failure = result && !result.ok ? result : undefined;
  const current = failure?.draft ?? draft;
  return (
    <>
      <Title>Edit article — Conduit</Title>
      <Editor key={JSON.stringify(current)} draft={current} errors={failure?.errors} />
    </>
  );
});

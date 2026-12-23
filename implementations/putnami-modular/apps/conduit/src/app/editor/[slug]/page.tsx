import { page, useActionData, useLoaderData } from '@putnami/web';
import { Editor, type EditorValues } from '../../../components/editor';
import type { FormFailure } from '../../../server/forms';

export default page().render(function EditArticlePage() {
  const { article } = useLoaderData<{ article: EditorValues }>();
  const result = useActionData<unknown, FormFailure>();
  return <Editor initial={article} failure={result && !result.ok ? result : undefined} />;
});

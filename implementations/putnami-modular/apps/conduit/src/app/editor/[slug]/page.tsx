import { page, useActionData, useLoaderData } from '@putnami/web';
import { Editor, type EditorFailure, type EditorValues } from '../../../components/editor';

export default page().render(function EditArticlePage() {
  const values = useLoaderData<EditorValues>();
  const result = useActionData<unknown, EditorFailure>();
  const failed = result && !result.ok ? result : undefined;
  return <Editor values={failed ?? values} errors={failed?.errors} />;
});

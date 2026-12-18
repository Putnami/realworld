import { page, useActionData, useLoaderData } from '@putnami/web';
import { Editor, type EditorFailure, type EditorValues } from '../../../lib/editor';

export default page().render(function EditArticlePage() {
  const { article } = useLoaderData<{ article: EditorValues }>();
  const result = useActionData<unknown, EditorFailure>();
  const failure = result && !result.ok ? result : undefined;
  return <Editor key={JSON.stringify(failure?.tags ?? [])} initial={article} failure={failure} />;
});

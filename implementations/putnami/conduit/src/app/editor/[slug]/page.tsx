import { page, useActionData, useLoaderData } from '@putnami/web';
import type { ErrorBody } from '../../../lib';
import { Editor, type EditorValues } from '../../../ui';

export default page().render(function EditArticlePage() {
  const { values } = useLoaderData<{ values: EditorValues }>();
  const result = useActionData<unknown, ErrorBody>();
  return <Editor values={values} errors={result && !result.ok ? result.errors : undefined} />;
});

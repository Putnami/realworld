import { page, useActionData, useLoaderData } from '@putnami/web';
import { Editor, type EditorValues } from '../../../components/editor';
import type { FormFailure } from '../../../lib/forms';

export default page().render(function EditArticlePage() {
  const { values } = useLoaderData<{ values: EditorValues }>();
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  return <Editor values={(failed?.values as unknown as EditorValues | undefined) ?? values} errors={failed?.errors} />;
});

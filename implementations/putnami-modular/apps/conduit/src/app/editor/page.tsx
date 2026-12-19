import { page, useActionData } from '@putnami/web';
import { Editor, type EditorFailure } from '../../components/editor';

export default page().render(function NewArticlePage() {
  const result = useActionData<unknown, EditorFailure>();
  const failed = result && !result.ok ? result : undefined;
  return <Editor values={failed ?? { title: '', description: '', body: '', tagList: [] }} errors={failed?.errors} />;
});

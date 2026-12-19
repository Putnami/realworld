import { page, useLoaderData } from '@putnami/web';
import { EditorView, type EditorValues } from '../../../ui/editor';

export default page().render(function EditArticlePage() {
  return <EditorView initial={useLoaderData<EditorValues>()} />;
});

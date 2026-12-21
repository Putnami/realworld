import { page, useLoaderData } from '@putnami/web';
import { EditorForm, type EditorValues } from '../../../components/EditorForm';

export default page().render(function EditArticlePage() {
  return <EditorForm initial={useLoaderData<EditorValues>()} />;
});

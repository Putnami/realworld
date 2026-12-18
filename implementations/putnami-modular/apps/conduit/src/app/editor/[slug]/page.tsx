import { page, useLoaderData } from '@putnami/web';
import { Editor, type EditorValues } from '../../../components/Editor';

export default page().render(function EditArticlePage() {
  const { article } = useLoaderData<{ article: EditorValues }>();
  return <Editor initial={article} />;
});

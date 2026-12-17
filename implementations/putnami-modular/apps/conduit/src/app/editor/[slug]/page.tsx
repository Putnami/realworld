import { page } from '@putnami/web';
import { Editor } from '../../../ui/Editor';

export default page().render(function EditArticlePage() {
  return <Editor />;
});

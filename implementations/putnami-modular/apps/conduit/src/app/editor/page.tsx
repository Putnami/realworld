import { page } from '@putnami/web';
import { Editor } from '../../components/Editor';

export default page().render(function NewArticlePage() {
  return <Editor initial={{ title: '', description: '', body: '', tagList: [] }} />;
});

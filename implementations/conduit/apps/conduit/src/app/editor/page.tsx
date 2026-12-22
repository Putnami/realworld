import { page } from '@putnami/web';
import { EditorForm } from '../../components/EditorForm';

export default page().render(function NewArticlePage() {
  return <EditorForm initial={{ title: '', description: '', body: '', tagList: [] }} />;
});

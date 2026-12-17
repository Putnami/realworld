import { EditorForm } from "./EditorForm";

export function EditorPage({ article }: { article: React.ComponentProps<typeof EditorForm>["article"] }) {
  return (
    <div className="editor-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-10 offset-md-1 col-xs-12">
            <EditorForm article={article} />
          </div>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useActionState, useState } from "react";
import { saveArticleAction, type FormState } from "@/app/actions";
import { ErrorList } from "./ErrorList";

type Draft = { slug?: string; title: string; description: string; body: string; tagList: string[] };

export function EditorForm({ article }: { article: Draft }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveArticleAction, { errors: [] });
  const [tags, setTags] = useState(article.tagList);
  const [tag, setTag] = useState("");

  function addTag() {
    const value = tag.trim();
    if (value && !tags.includes(value)) setTags([...tags, value]);
    setTag("");
  }

  return (
    <>
      <ErrorList errors={state.errors} />
      <form action={action}>
        <input type="hidden" name="slug" value={article.slug ?? ""} />
        <input type="hidden" name="tagList" value={JSON.stringify(tags)} />
        <fieldset disabled={pending}>
          <fieldset className="form-group">
            <input
              type="text"
              name="title"
              className="form-control form-control-lg"
              placeholder="Article Title"
              defaultValue={article.title}
            />
          </fieldset>
          <fieldset className="form-group">
            <input
              type="text"
              name="description"
              className="form-control"
              placeholder="What's this article about?"
              defaultValue={article.description}
            />
          </fieldset>
          <fieldset className="form-group">
            <textarea
              name="body"
              className="form-control"
              rows={8}
              placeholder="Write your article (in markdown)"
              defaultValue={article.body}
            ></textarea>
          </fieldset>
          <fieldset className="form-group">
            <input
              type="text"
              name="tag"
              className="form-control"
              placeholder="Enter tags"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTag();
                }
              }}
            />
            <div className="tag-list">
              {tags.map((t) => (
                <span key={t} className="tag-default tag-pill">
                  <i className="ion-close-round" onClick={() => setTags(tags.filter((x) => x !== t))}></i> {t}
                </span>
              ))}
            </div>
          </fieldset>
          <button className="btn btn-lg pull-xs-right btn-primary" type="submit">
            Publish Article
          </button>
        </fieldset>
      </form>
    </>
  );
}

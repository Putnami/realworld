"use client";

import { useActionState, useEffect, useState } from "react";
import { saveArticleAction, type FormState } from "@/app/actions";
import { ErrorList } from "./error-list";

type Initial = { slug?: string; title: string; description: string; body: string; tagList: string[] };

export function EditorForm({ initial }: { initial: Initial }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveArticleAction, {});
  const [tags, setTags] = useState<string[]>(initial.tagList);
  const [tagInput, setTagInput] = useState("");
  // Tags are added with Enter, which needs JavaScript: keep the field disabled until hydrated.
  const [hydrated, setHydrated] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setHydrated(true), []);
  const v = { ...initial, ...state.values };

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setTagInput("");
  };

  return (
    <div className="editor-page">
      <div className="container page">
        <div className="row">
          <div className="col-md-10 offset-md-1 col-xs-12">
            <ErrorList errors={state.errors} />
            <form action={action} key={state.nonce}>
              {initial.slug && <input type="hidden" name="slug" value={initial.slug} />}
              <input type="hidden" name="tagList" value={JSON.stringify(tags)} />
              <fieldset>
                <fieldset className="form-group">
                  <input
                    type="text"
                    className="form-control form-control-lg"
                    name="title"
                    placeholder="Article Title"
                    defaultValue={v.title}
                  />
                </fieldset>
                <fieldset className="form-group">
                  <input
                    type="text"
                    className="form-control"
                    name="description"
                    placeholder="What's this article about?"
                    defaultValue={v.description}
                  />
                </fieldset>
                <fieldset className="form-group">
                  <textarea
                    className="form-control"
                    rows={8}
                    name="body"
                    placeholder="Write your article (in markdown)"
                    defaultValue={v.body}
                  ></textarea>
                </fieldset>
                <fieldset className="form-group">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Enter tags"
                    disabled={!hydrated}
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === ",") {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    onBlur={addTag}
                  />
                  <div className="tag-list">
                    {tags.map((tag) => (
                      <span key={tag} className="tag-default tag-pill">
                        <i
                          className="ion-close-round"
                          role="button"
                          aria-label={`Remove tag ${tag}`}
                          onClick={() => setTags(tags.filter((t) => t !== tag))}
                        ></i>{" "}
                        {tag}
                      </span>
                    ))}
                  </div>
                </fieldset>
                <button className="btn btn-lg pull-xs-right btn-primary" type="submit" disabled={pending}>
                  Publish Article
                </button>
              </fieldset>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

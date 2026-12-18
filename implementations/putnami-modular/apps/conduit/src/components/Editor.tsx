import { CsrfInput, useActionData } from '@putnami/web';
import { useState } from 'react';
import type { FormFailure } from '../lib/types';
import { ErrorList } from './ErrorList';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

/**
 * The article form. Tags live in React state once the page hydrates and travel
 * as JSON in a hidden field; without JavaScript the text typed in the tag
 * input is still read as one tag.
 */
export function Editor({ initial }: { initial: EditorValues }) {
  const result = useActionData<unknown, FormFailure & { values?: EditorValues }>();
  const failed = result && !result.ok ? result : undefined;
  const values = failed?.values ?? initial;
  const [tags, setTags] = useState<string[]>(values.tagList);
  const [draft, setDraft] = useState('');

  const addTag = () => {
    const tag = draft.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setDraft('');
  };

  const removeTag = (tag: string) => setTags(tags.filter((t) => t !== tag));

  return (
    <div className='editor-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <ErrorList errors={failed?.errors} />
            <form method='post'>
              <CsrfInput />
              <input type='hidden' name='tags' value={JSON.stringify(tags)} />
              <fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    className='form-control form-control-lg'
                    name='title'
                    placeholder='Article Title'
                    defaultValue={values.title}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    className='form-control'
                    name='description'
                    placeholder="What's this article about?"
                    defaultValue={values.description}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <textarea
                    className='form-control'
                    rows={8}
                    name='body'
                    placeholder='Write your article (in markdown)'
                    defaultValue={values.body}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    className='form-control'
                    name='tagInput'
                    placeholder='Enter tags'
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                  />
                  <div className='tag-list'>
                    {tags.map((tag) => (
                      <span key={tag} className='tag-default tag-pill'>
                        <button
                          type='button'
                          aria-label={`Remove tag ${tag}`}
                          onClick={() => removeTag(tag)}
                          style={{ border: 0, background: 'none', padding: 0, color: 'inherit' }}
                        >
                          <i className='ion-close-round' />
                        </button>{' '}
                        {tag}
                      </span>
                    ))}
                  </div>
                </fieldset>
                <button className='btn btn-lg pull-xs-right btn-primary' type='submit'>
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

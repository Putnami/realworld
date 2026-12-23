import { CsrfInput, Form } from '@putnami/web';
import { useRef, useState } from 'react';
import type { FormFailure } from '../server/forms';
import { ErrorMessages } from './errors';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

/**
 * The article form. Tags are added with Enter and removed with their cross;
 * the tag input sits outside the form so that Enter never submits it, and the
 * list travels in the hidden `tagList` field as JSON.
 */
export function Editor({ initial, failure }: { initial: EditorValues; failure?: FormFailure | undefined }) {
  const [tags, setTags] = useState<string[]>(initial.tagList);
  const tagInput = useRef<HTMLInputElement>(null);
  const addTag = () => {
    const value = tagInput.current?.value.trim() ?? '';
    if (value && !tags.includes(value)) setTags([...tags, value]);
    if (tagInput.current) tagInput.current.value = '';
  };
  const removeTag = (tag: string) => setTags(tags.filter((t) => t !== tag));
  const v = (field: 'title' | 'description' | 'body') => failure?.values?.[field] ?? initial[field];
  return (
    <div className='editor-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <ErrorMessages errors={failure?.errors} />
            <Form method='post' id='editor-form'>
              <CsrfInput />
              <input type='hidden' name='tagList' value={JSON.stringify(tags)} />
              <fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    name='title'
                    className='form-control form-control-lg'
                    placeholder='Article Title'
                    defaultValue={v('title')}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    name='description'
                    className='form-control'
                    placeholder="What's this article about?"
                    defaultValue={v('description')}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <textarea
                    name='body'
                    className='form-control'
                    rows={8}
                    placeholder='Write your article (in markdown)'
                    defaultValue={v('body')}
                  />
                </fieldset>
              </fieldset>
            </Form>
            <fieldset className='form-group'>
              <input
                ref={tagInput}
                type='text'
                className='form-control'
                placeholder='Enter tags'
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
                      aria-label={`Remove ${tag}`}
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
            <button className='btn btn-lg pull-xs-right btn-primary' type='submit' form='editor-form'>
              Publish Article
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import { CsrfInput, Form, useActionData } from '@putnami/web';
import { useState } from 'react';
import type { FormFailure } from '../lib/view';
import { ErrorList } from './ErrorList';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

/** The article editor: tags are added with Enter and removed with their cross, then posted as one JSON field. */
export function EditorForm({ initial }: { initial: EditorValues }) {
  const result = useActionData<unknown, FormFailure>();
  const failed = result && !result.ok ? result : undefined;
  const [tags, setTags] = useState<string[]>(initial.tagList);
  const [pending, setPending] = useState('');

  function addTag() {
    const tag = pending.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setPending('');
  }

  return (
    <div className='editor-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <ErrorList errors={failed?.errors} />
            <Form method='post'>
              <CsrfInput />
              <input type='hidden' name='tagList' value={JSON.stringify(tags)} />
              <fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    className='form-control form-control-lg'
                    name='title'
                    placeholder='Article Title'
                    defaultValue={initial.title}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    className='form-control'
                    name='description'
                    placeholder="What's this article about?"
                    defaultValue={initial.description}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <textarea
                    className='form-control'
                    rows={8}
                    name='body'
                    placeholder='Write your article (in markdown)'
                    defaultValue={initial.body}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    className='form-control'
                    name='tagInput'
                    placeholder='Enter tags'
                    value={pending}
                    onChange={(event) => setPending(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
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
                          onClick={() => setTags(tags.filter((t) => t !== tag))}
                          style={{ border: 0, background: 'none', padding: 0, color: 'inherit', cursor: 'pointer' }}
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
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
}

import { CsrfInput } from '@putnami/web';
import { useState } from 'react';
import type { FieldErrors } from '../lib/types';
import { ErrorList } from './ErrorList';

export interface EditorDraft {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

export interface EditorProps {
  draft: EditorDraft;
  errors?: FieldErrors;
}

/**
 * The article form. Tags are pills held in the browser and posted as one JSON
 * field; without JavaScript, Enter in the tag input posts the `addTag` intent
 * (the form's first submit button) and the server adds the tag.
 */
export function Editor({ draft, errors }: EditorProps) {
  const [tags, setTags] = useState<string[]>(draft.tagList);
  const [pending, setPending] = useState('');

  const addTag = () => {
    const tag = pending.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setPending('');
  };

  return (
    <div className='editor-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <ErrorList errors={errors} />
            <form method='post'>
              <CsrfInput />
              <button type='submit' name='intent' value='addTag' hidden tabIndex={-1} aria-hidden='true' />
              <input type='hidden' name='tagList' value={JSON.stringify(tags)} />
              <fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    className='form-control form-control-lg'
                    name='title'
                    placeholder='Article Title'
                    defaultValue={draft.title}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    className='form-control'
                    name='description'
                    placeholder="What's this article about?"
                    defaultValue={draft.description}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <textarea
                    className='form-control'
                    rows={8}
                    name='body'
                    placeholder='Write your article (in markdown)'
                    defaultValue={draft.body}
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
                          style={{ border: 0, background: 'none', padding: 0, color: 'inherit' }}
                        >
                          <i className='ion-close-round' />
                        </button>{' '}
                        {tag}
                      </span>
                    ))}
                  </div>
                </fieldset>
                <button className='btn btn-lg pull-xs-right btn-primary' type='submit' name='intent' value='publish'>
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

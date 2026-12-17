import { CsrfInput, useActionData, useLoaderData } from '@putnami/web';
import { type KeyboardEvent, useState } from 'react';
import type { EditorData, EditorState } from '../lib/editor';
import { ErrorList } from './ErrorList';
import { Shell } from './Shell';

/**
 * The article editor. Its tags live in hidden inputs: with JavaScript, Enter in
 * the tag field and the close icons change them in place; without it, they post
 * the form, which comes back with the tags changed.
 */
export function Editor() {
  const data = useLoaderData<EditorData>();
  const result = useActionData<unknown, EditorState>();
  const state = result && !result.ok ? result : undefined;
  const [tags, setTags] = useState<string[]>(state?.tags ?? data.tags);
  const [tagInput, setTagInput] = useState('');

  const addTag = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const tag = tagInput.trim();
    if (tag !== '' && !tags.includes(tag)) setTags([...tags, tag]);
    setTagInput('');
  };

  return (
    <Shell user={data.user} active='editor'>
      <div className='editor-page'>
        <div className='container page'>
          <div className='row'>
            <div className='col-md-10 offset-md-1 col-xs-12'>
              <ErrorList errors={state?.errors} />
              <form method='post'>
                <CsrfInput />
                {/* The default button of the form: Enter in a field adds the typed tag instead of publishing. */}
                <button type='submit' name='intent' value='add-tag' hidden tabIndex={-1} aria-hidden='true' />
                <fieldset>
                  <fieldset className='form-group'>
                    <input
                      type='text'
                      className='form-control form-control-lg'
                      name='title'
                      placeholder='Article Title'
                      defaultValue={state?.title ?? data.title}
                    />
                  </fieldset>
                  <fieldset className='form-group'>
                    <input
                      type='text'
                      className='form-control'
                      name='description'
                      placeholder="What's this article about?"
                      defaultValue={state?.description ?? data.description}
                    />
                  </fieldset>
                  <fieldset className='form-group'>
                    <textarea
                      className='form-control'
                      rows={8}
                      name='body'
                      placeholder='Write your article (in markdown)'
                      defaultValue={state?.body ?? data.body}
                    />
                  </fieldset>
                  <fieldset className='form-group'>
                    <input
                      type='text'
                      className='form-control'
                      name='tagInput'
                      placeholder='Enter tags'
                      value={tagInput}
                      onChange={(event) => setTagInput(event.target.value)}
                      onKeyDown={addTag}
                    />
                    <div className='tag-list'>
                      {tags.map((tag) => (
                        <span key={tag} className='tag-default tag-pill'>
                          <input type='hidden' name='tagList' value={tag} />
                          <button
                            type='submit'
                            name='intent'
                            value={`remove-tag:${tag}`}
                            className='tag-remove'
                            style={{ background: 'none', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }}
                            onClick={(event) => {
                              event.preventDefault();
                              setTags(tags.filter((t) => t !== tag));
                            }}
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
    </Shell>
  );
}

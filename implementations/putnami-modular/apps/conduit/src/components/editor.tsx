import { CsrfInput } from '@putnami/web';
import { type KeyboardEvent, useState } from 'react';
import { ErrorMessages } from './forms';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

export interface EditorFailure extends EditorValues {
  errors: string[];
}

/**
 * The article editor. Enter in the tag field adds a tag, the cross of a tag
 * removes it; the tags travel as JSON in a hidden field. Text left in the tag
 * field when the form is sent counts as tags too.
 */
export function Editor({ values, errors }: { values: EditorValues; errors?: string[] | undefined }) {
  const [tags, setTags] = useState<string[]>(values.tagList);
  const [draft, setDraft] = useState('');

  const addTag = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const tag = draft.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setDraft('');
  };

  return (
    <div className='editor-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <ErrorMessages errors={errors} />
            <form method='post'>
              <CsrfInput />
              <input type='hidden' name='tagList' value={JSON.stringify(tags)} />
              <fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    name='title'
                    className='form-control form-control-lg'
                    placeholder='Article Title'
                    defaultValue={values.title}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    name='description'
                    className='form-control'
                    placeholder="What's this article about?"
                    defaultValue={values.description}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <textarea
                    name='body'
                    className='form-control'
                    rows={8}
                    placeholder='Write your article (in markdown)'
                    defaultValue={values.body}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    name='tagInput'
                    className='form-control'
                    placeholder='Enter tags'
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={addTag}
                  />
                  <div className='tag-list'>
                    {tags.map((tag) => (
                      <span key={tag} className='tag-default tag-pill'>
                        <button
                          type='button'
                          aria-label={`Remove ${tag}`}
                          style={{ border: 0, background: 'none', padding: 0, color: 'inherit', cursor: 'pointer' }}
                          onClick={() => setTags(tags.filter((t) => t !== tag))}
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

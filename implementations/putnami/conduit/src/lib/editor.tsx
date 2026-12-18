import { CsrfInput } from '@putnami/web';
import { useState } from 'react';
import { ErrorList } from './view';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tags: string[];
}

export interface EditorFailure extends EditorValues {
  errors: string[];
}

/**
 * The article editor. A tag is added with Enter: once hydrated, the page keeps the tags
 * itself; before that, Enter posts the form and the action adds the tag and renders it back.
 */
export function Editor({ initial, failure }: { initial: EditorValues; failure?: EditorFailure | undefined }) {
  const values = failure ?? initial;
  const [tags, setTags] = useState<string[]>(values.tags);
  const [tagInput, setTagInput] = useState('');

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setTagInput('');
  };

  return (
    <div className='editor-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <ErrorList errors={failure?.errors} />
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
                    value={tagInput}
                    onChange={(event) => setTagInput(event.target.value)}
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
                          style={{ background: 'none', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }}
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

import { CsrfInput, Form } from '@putnami/web';
import { useState } from 'react';
import { ErrorMessages } from './errors';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

export interface EditorFailure {
  values: EditorValues;
  errors: Record<string, string[]>;
}

/** The article form: Enter in the tag field adds a tag, each tag posts as a `tagList` field. */
export function Editor({ initial, errors }: { initial: EditorValues; errors?: Record<string, string[]> | undefined }) {
  const [tags, setTags] = useState<string[]>(initial.tagList);
  const [draft, setDraft] = useState('');
  const removeTag = (tag: string) => setTags(tags.filter((other) => other !== tag));
  const addDraft = () => {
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
            <Form method='post'>
              <CsrfInput />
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
                    placeholder='Enter tags'
                    name='tagDraft'
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        addDraft();
                      }
                    }}
                  />
                  <div className='tag-list'>
                    {tags.map((tag) => (
                      <span key={tag} className='tag-default tag-pill'>
                        <button
                          type='button'
                          className='tag-remove'
                          aria-label={`Remove ${tag}`}
                          onClick={() => removeTag(tag)}
                          style={{ background: 'none', border: 0, padding: 0, color: 'inherit', cursor: 'pointer' }}
                        >
                          <i className='ion-close-round' />
                        </button>
                        {` ${tag}`}
                        <input type='hidden' name='tagList' value={tag} />
                      </span>
                    ))}
                  </div>
                </fieldset>
                <input type='hidden' name='tagsSent' value='1' />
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

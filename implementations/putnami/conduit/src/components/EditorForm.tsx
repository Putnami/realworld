import { CsrfInput, Form } from '@putnami/web';
import { useState } from 'react';
import { ErrorList } from './ErrorList';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

/** The article editor: Enter in the tag input adds a tag, which the hidden `tags` field carries as JSON. */
export function EditorForm({
  values,
  errors,
}: {
  values: EditorValues;
  errors?: Record<string, string[]> | undefined;
}) {
  const [tags, setTags] = useState<string[]>(values.tagList);
  const [draft, setDraft] = useState('');
  const addTag = () => {
    const tag = draft.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setDraft('');
  };
  return (
    <div className='editor-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <ErrorList errors={errors} />
            <Form method='post'>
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
                    onChange={(event) => setDraft(event.target.value)}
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
                          style={{ border: 0, background: 'none', padding: 0, color: 'inherit', cursor: 'pointer' }}
                          onClick={() => setTags(tags.filter((t) => t !== tag))}
                        >
                          <i
                            className='ion-close-round'
                            style={{ display: 'inline-block', minWidth: '1em', minHeight: '1em' }}
                          />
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

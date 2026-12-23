import { CsrfInput, Form } from '@putnami/web';
import { useState } from 'react';
import { ErrorList } from './ErrorList';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

/** The article form: Enter in the tag field adds a tag pill; the tags post as one `tags` field. */
export function Editor({ values, errors }: { values: EditorValues; errors?: Record<string, string[]> | undefined }) {
  const [tags, setTags] = useState(values.tagList);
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
            <ErrorList errors={errors} />
            <Form method='post'>
              <CsrfInput />
              <input type='hidden' name='tags' value={tags.join(',')} />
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
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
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

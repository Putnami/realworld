import { CsrfInput, Form, useActionData } from '@putnami/web';
import { type KeyboardEvent, useState } from 'react';
import { ErrorList } from './components';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

export interface EditorFailure {
  errors: string[];
  values: EditorValues;
}

export function EditorView({ initial }: { initial: EditorValues }) {
  const result = useActionData<unknown, EditorFailure>();
  const failed = result && !result.ok ? result : undefined;
  const values = failed?.values ?? initial;
  const [tags, setTags] = useState<string[]>(values.tagList);
  const [tagInput, setTagInput] = useState('');

  const addTag = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const tag = tagInput.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setTagInput('');
  };

  return (
    <div className='editor-page'>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <ErrorList errors={failed?.errors} />
            <Form method='post'>
              <CsrfInput />
              <input type='hidden' name='tags' value={tags.join(',')} />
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
                    onKeyDown={addTag}
                  />
                  <div className='tag-list'>
                    {tags.map((tag) => (
                      <span key={tag} className='tag-default tag-pill'>
                        <i
                          className='ion-close-round'
                          role='button'
                          tabIndex={0}
                          aria-label={`Remove ${tag}`}
                          onClick={() => setTags(tags.filter((t) => t !== tag))}
                          onKeyDown={() => setTags(tags.filter((t) => t !== tag))}
                        />{' '}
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

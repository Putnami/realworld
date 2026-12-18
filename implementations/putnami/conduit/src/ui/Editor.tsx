import { CsrfInput, Form, Title } from '@putnami/web';
import { useState } from 'react';
import { ErrorList } from './ErrorList';
import { useFormFailure } from './forms';

export interface EditorValues {
  title: string;
  description: string;
  body: string;
  tagList: string[];
}

export function Editor({ initial }: { initial: EditorValues }) {
  const failure = useFormFailure();
  const start = failure ? { ...initial, ...failure.values } : initial;
  const [tags, setTags] = useState<string[]>(
    failure?.values['tagList'] ? (JSON.parse(failure.values['tagList']) as string[]) : initial.tagList,
  );
  const [pending, setPending] = useState('');

  const addTag = () => {
    const tag = pending.trim();
    if (tag && !tags.includes(tag)) setTags([...tags, tag]);
    setPending('');
  };

  return (
    <div className='editor-page'>
      <Title>Editor — Conduit</Title>
      <div className='container page'>
        <div className='row'>
          <div className='col-md-10 offset-md-1 col-xs-12'>
            <ErrorList errors={failure?.errors} />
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
                    defaultValue={start.title}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <input
                    type='text'
                    className='form-control'
                    name='description'
                    placeholder="What's this article about?"
                    defaultValue={start.description}
                  />
                </fieldset>
                <fieldset className='form-group'>
                  <textarea
                    className='form-control'
                    rows={8}
                    name='body'
                    placeholder='Write your article (in markdown)'
                    defaultValue={start.body}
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
                          className='tag-remove'
                          aria-label={`Remove ${tag}`}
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
            </Form>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The article fields of the editor form; the tags travel as JSON, plus any tag still being typed. */
export function editorInput(form: Record<string, string>) {
  let tagList: string[] = [];
  try {
    const parsed: unknown = JSON.parse(form['tagList'] ?? '[]');
    if (Array.isArray(parsed)) tagList = parsed.filter((t): t is string => typeof t === 'string');
  } catch {
    tagList = (form['tagList'] ?? '').split(',');
  }
  const pending = (form['tagInput'] ?? '').trim();
  if (pending) tagList.push(pending);
  const values = {
    title: form['title'] ?? '',
    description: form['description'] ?? '',
    body: form['body'] ?? '',
    tagList: JSON.stringify(tagList),
  };
  return { input: { title: values.title, description: values.description, body: values.body, tagList }, values };
}

/** The article fields of the editor form: the tag pills of `tags` and a tag left typed in `tagInput`. */
export function articleFields(fields: Record<string, string>) {
  const tags = [...(fields['tags'] ?? '').split(','), fields['tagInput'] ?? '']
    .map((tag) => tag.trim())
    .filter(Boolean);
  return {
    title: fields['title'] ?? '',
    description: fields['description'] ?? '',
    body: fields['body'] ?? '',
    tagList: [...new Set(tags)],
  };
}

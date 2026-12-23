/** Reads the object under `key` of a JSON body, `{ "user": { ... } }`: an empty object when absent. */
export async function section(body: Promise<unknown> | unknown, key: string): Promise<Record<string, unknown>> {
  const value = (await body) as Record<string, unknown> | null | undefined;
  const inner = value && typeof value === 'object' ? value[key] : undefined;
  return inner && typeof inner === 'object' && !Array.isArray(inner) ? (inner as Record<string, unknown>) : {};
}

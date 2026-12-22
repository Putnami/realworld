/**
 * Checks that deleting an account leaves nothing of it in the database: every row of every table
 * is the same after a user registered, did everything, and deleted their account, as before.
 * It knows no table name. Reads BASE_URL (the application) and DATABASE_URL (its database).
 */
import { SQL } from 'bun';

const base = `${process.env['BASE_URL']}/api`;
const sql = new SQL(process.env['DATABASE_URL'] ?? '');

async function rows(): Promise<Map<string, number>> {
  const tables = await sql`
    SELECT table_schema AS schema, table_name AS name FROM information_schema.tables
    WHERE table_type = 'BASE TABLE' AND table_schema NOT IN ('pg_catalog', 'information_schema')
  `;
  const seen = new Map<string, number>();
  for (const { schema, name } of tables) {
    for (const { row } of await sql.unsafe(`SELECT to_jsonb(t)::text AS row FROM "${schema}"."${name}" t`)) {
      const key = `${schema}.${name} ${row}`;
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  }
  return seen;
}

async function call(method: string, path: string, token?: string, body?: unknown) {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Token ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path} answered ${response.status}`);
  return response.status === 204 ? null : response.json();
}

const run = Date.now().toString(36);
async function register(prefix: string) {
  const username = `${prefix}${run}`;
  const { user } = await call('POST', '/users', undefined, {
    user: { username, email: `${username}@example.com`, password: 'password123' },
  });
  return { username, token: user.token as string };
}
async function publish(token: string, title: string): Promise<string> {
  const body = { article: { title, description: 'd', body: 'b', tagList: [`tag${run}`] } };
  return (await call('POST', '/articles', token, body)).article.slug;
}

const stays = await register('stays');
const other = await register('other');
const kept = await publish(stays.token, 'Kept');
await call('POST', `/profiles/${stays.username}/follow`, other.token);
await call('POST', `/articles/${kept}/favorite`, other.token);
const before = await rows();

const leaves = await register('leaves');
const gone = await publish(leaves.token, 'Gone');
await publish(leaves.token, 'Gone too');
for (const [actor, slug, username] of [
  [leaves, kept, stays.username],
  [stays, gone, leaves.username],
] as const) {
  await call('POST', `/profiles/${username}/follow`, actor.token);
  await call('POST', `/articles/${slug}/favorite`, actor.token);
  await call('POST', `/articles/${slug}/bookmark`, actor.token);
  await call('POST', `/articles/${slug}/comments`, actor.token, { comment: { body: `from ${run}` } });
}
await call('POST', `/articles/${gone}/comments`, other.token, { comment: { body: 'third party' } });
await call('POST', `/profiles/${other.username}/block`, leaves.token);
await call('POST', `/profiles/${leaves.username}/block`, other.token);
await call('DELETE', '/user', leaves.token, { user: { password: 'password123' } });

const after = await rows();
const left = [...after].filter(([row, n]) => n > (before.get(row) ?? 0)).map(([row]) => `left behind: ${row}`);
const lost = [...before].filter(([row, n]) => n > (after.get(row) ?? 0)).map(([row]) => `lost or changed: ${row}`);
for (const line of [...left, ...lost]) console.log(line.slice(0, 300));
console.log(
  `${after.size} rows after, ${before.size} before: ${left.length} left behind, ${lost.length} lost or changed`,
);
await sql.end();
process.exit(left.length + lost.length === 0 ? 0 : 1);

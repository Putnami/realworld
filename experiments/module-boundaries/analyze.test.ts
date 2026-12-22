/**
 * Plants one violation of each kind in each variant, and checks what the analyzer counts.
 *
 *   CHECKOUT=<a checkout of a variant where `putnami install` ran> bun test experiments/module-boundaries
 *
 * The variants are read from git: from their base commits, or from the refs FOLDERS, MODULES and PROJECTS name.
 */
import { beforeAll, describe, expect, it } from 'bun:test';
import { appendFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { analyze, type Files, linesSince, load, ROOT, tablesInSql, typescriptOf } from './analyze';
import bases from './bases.json';

const repo = path.resolve(import.meta.dir, '../..');
const checkout = process.env['CHECKOUT'];
if (!checkout) throw new Error('CHECKOUT names a checkout of a variant where `putnami install` ran');
const ts = typescriptOf(checkout);

interface Variant {
  name: string;
  ref: string;
  /** The path of a file of a module's source or tests. */
  src: (module: string, file: string) => string;
  test: (module: string, file: string) => string;
  /** The specifier of a module, or of a file inside it, from another module or from src/api/tags/. */
  from: (module: string, file?: string) => string;
  fromApi: (module: string, file?: string) => string;
}

const inApp = (name: string, ref: string): Variant => ({
  name,
  ref,
  src: (module, file) => `apps/conduit/src/${module}/${file}`,
  test: (module, file) => `apps/conduit/test/${module}/${file}`,
  from: (module, file) => `../${module}${file ? `/${file}` : ''}`,
  fromApi: (module, file) => `../../${module}${file ? `/${file}` : ''}`,
});
const inProjects = (module: string, file?: string) => `${module}${file ? `/src/${file}` : ''}`;
const VARIANTS: Variant[] = [
  inApp('folders', process.env['FOLDERS'] ?? bases.folders),
  inApp('modules', process.env['MODULES'] ?? bases.modules),
  {
    name: 'projects',
    ref: process.env['PROJECTS'] ?? bases.projects,
    src: (module, file) => `domains/${module}/src/${file}`,
    test: (module, file) => `domains/${module}/test/${file}`,
    from: inProjects,
    fromApi: inProjects,
  },
];

for (const v of VARIANTS) {
  describe(v.name, () => {
    let base: Files;
    beforeAll(async () => {
      base = await load(repo, v.ref);
    });

    /** The report once these files are added, or these lines prepended to files that exist. */
    const planted = (changes: Record<string, string>) => {
      const files = new Map(base);
      for (const [file, text] of Object.entries(changes)) files.set(file, `${text}\n${files.get(file) ?? ''}`);
      return analyze(ts, files);
    };
    const service = v.src('profiles', 'profile.service.ts');

    it('starts at zero, with five modules', () => {
      const report = analyze(ts, base);
      expect(report.modules).toEqual(['articles', 'bookmarks', 'comments', 'identity', 'profiles']);
      expect(report.totals).toEqual({ reachIns: 0, tableUses: 0, cycles: 0, violations: 0, inTests: 0 });
      expect(report.unresolved).toEqual([]);
      expect(Object.keys(report.tables).sort()).toEqual([
        'article_tags',
        'articles',
        'bookmarks',
        'comments',
        'favorites',
        'follows',
        'users',
      ]);
    });

    it.each([
      ['a value', (s: string) => `import { issueToken } from '${s}';`],
      ['a type', (s: string) => `import type { issueToken } from '${s}';`],
      ['a re-export', (s: string) => `export { issueToken } from '${s}';`],
      ['a whole file', (s: string) => `export * from '${s}';`],
      ['a dynamic import', (s: string) => `const later = () => import('${s}');`],
      ['an import type', (s: string) => `type T = import('${s}').Token;`],
    ])('counts a reach-in import of %s', (_, line) => {
      const report = planted({ [service]: line(v.from('identity', 'tokens')) });
      expect(report.totals).toMatchObject({ reachIns: 1, tableUses: 0 });
      expect(report.reachIns[0]).toMatchObject({ from: 'profiles', to: 'identity', file: service, line: 1 });
    });

    it('counts one from an endpoint, and one from a test apart', () => {
      const line = (s: string) => `import { issueToken } from '${s}';`;
      const api = planted({ 'apps/conduit/src/api/tags/get.ts': line(v.fromApi('identity', 'tokens')) });
      expect(api.reachIns).toMatchObject([{ from: 'app', to: 'identity' }]);
      const specifier = v.name === 'projects' ? v.from('identity', 'tokens') : '../../src/identity/tokens';
      const test = planted({ [v.test('profiles', 'profile.service.test.ts')]: line(specifier) });
      expect(test.totals).toMatchObject({ violations: 0, inTests: 1 });
    });

    it('accepts the public entry', () => {
      const report = planted({ [service]: `import { issueToken } from '${v.from('identity')}';` });
      expect(report.totals.violations).toBe(0);
    });

    it('counts a table imported past the entry, and one the entry publishes', () => {
      const past = planted({ [service]: `import { UsersTable } from '${v.from('identity', 'users.table')}';` });
      expect(past.totals).toMatchObject({ reachIns: 1, tableUses: 1 });
      const published = planted({
        [v.src('identity', 'index.ts')]: `export { UsersTable } from './users.table';`,
        [service]: `import { UsersTable as Users } from '${v.from('identity')}';`,
      });
      expect(published.totals).toMatchObject({ reachIns: 0, tableUses: 1 });
      expect(published.tableUses[0]).toMatchObject({ kind: 'table-import', from: 'profiles', to: 'identity' });
      expect(published.surface['identity']?.tables).toEqual(['UsersTable']);
    });

    it("counts a second declaration of another module's table", () => {
      const report = planted({ [service]: `const Users = Table('users', { id: Key(Uuid) });` });
      expect(report.tableUses).toMatchObject([{ kind: 'table-redeclared', from: 'profiles', to: 'identity' }]);
    });

    it.each([
      ['a join', 'const q = (c) => c`SELECT u.id FROM follows f JOIN users u ON u.id = f.followee_id`;', 1],
      ['two tables', 'const q = (c) => c`SELECT 1 FROM articles a, users u WHERE a.author_id = u.id`;', 2],
      [
        'a subquery',
        'const q = (c, x) => c`SELECT 1 FROM follows WHERE ${x} IN (SELECT id FROM "public"."users")`;',
        1,
      ],
      ['a write', "const q = (c) => c.unsafe('DELETE FROM comments WHERE id = 1');", 1],
      ['a text in pieces', "const q = (c) => c.unsafe('SELECT id ' + 'FROM users ' + 'LIMIT 1');", 1],
      ['a foreign key', 'const sql = `CREATE TABLE mutes (id UUID REFERENCES users (id))`;', 1],
      ['an index', 'const sql = `CREATE INDEX articles_title ON articles (title)`;', 1],
    ])('counts SQL that names a table of another module: %s', (_, line, count) => {
      const report = planted({ [service]: line });
      expect(report.totals).toMatchObject({ reachIns: 0, tableUses: count });
      expect(report.tableUses.every((f) => f.kind === 'sql' && f.from === 'profiles')).toBe(true);
    });

    it('counts SQL in an endpoint, and in a module added later', () => {
      const line = 'export const q = (c) => c`SELECT 1 FROM users`;';
      expect(planted({ 'apps/conduit/src/api/tags/get.ts': line }).tableUses).toMatchObject([{ from: 'app' }]);
      const added: Record<string, string> = { [v.src('search', 'search.service.ts')]: line };
      if (v.name === 'projects') added['domains/search/package.json'] = '{"name": "search", "main": "src/index.ts"}';
      const report = planted(added);
      expect(report.modules).toContain('search');
      expect(report.tableUses).toMatchObject([{ from: 'search', to: 'identity' }]);
    });

    it('finds a cycle, through imports or through SQL', () => {
      const imports = planted({
        [v.src('identity', 'user.service.ts')]: `import type { Article } from '${v.from('articles')}';`,
      });
      expect(imports.cycles).toEqual([['articles', 'identity', 'profiles']]);
      expect(imports.totals).toMatchObject({ reachIns: 0, tableUses: 0, cycles: 1 });
      const sql = planted({ [service]: 'const q = (c) => c`SELECT count(*) FROM comments`;' });
      expect(sql.cycles).toEqual([['articles', 'comments', 'profiles']]);
    });

    it('measures the public surface', () => {
      const before = analyze(ts, base).surface['identity'];
      const after = planted({
        [v.src('identity', 'index.ts')]: `export { nullable, Extra } from './extra';`,
        [v.src('identity', 'extra.ts')]:
          'export const nullable = 1;\nexport class Extra { a() {} private b() {} #c = 1; constructor() {} }',
      }).surface['identity'];
      expect(after?.names).toBe((before?.names ?? 0) + 2);
      expect(after?.members).toBe((before?.members ?? 0) + 1);
    });

    it('does not count what it cannot see', () => {
      const report = planted({
        [service]: [
          "const table = 'users';",
          "const a = (c) => c`SELECT 1 FROM ${c('users')}`;",
          "const b = (c) => c.unsafe('SELECT 1 FROM ' + table);",
          'const d = (c) => c.unsafe(`SELECT 1 FROM ${table}`);',
        ].join('\n'),
      });
      expect(report.totals.violations).toBe(0);
    });

    it('counts lines by module since a commit, in commits and in the working tree', async () => {
      const dir = await mkdtemp(path.join(tmpdir(), 'analyze-'));
      try {
        const run = (...args: string[]) => Bun.spawnSync(['git', '-C', dir, ...args]);
        Bun.spawnSync(['git', 'clone', '-q', '--shared', '--no-checkout', repo, dir]);
        run(
          'checkout',
          '-q',
          '--detach',
          Bun.spawnSync(['git', '-C', repo, 'rev-parse', v.ref]).stdout.toString().trim(),
        );
        const at = (file: string) => path.join(dir, ROOT, file);
        await appendFile(at(v.src('articles', 'article.service.ts')), '// 1\n// 2\n// 3\n');
        await appendFile(at(v.test('articles', 'article.service.test.ts')), '// 1\n');
        await appendFile(at('apps/conduit/src/seed.ts'), '// 1\n');
        await appendFile(at('bun.lock'), '// generated\n');
        await appendFile(at(v.src('identity', 'new.ts')), 'export const a = 1;\nexport const b = 2;\n');
        const expected = {
          articles: { files: 2, added: 3, removed: 0, testAdded: 1, testRemoved: 0 },
          identity: { files: 1, added: 2, removed: 0, testAdded: 0, testRemoved: 0 },
          app: { files: 1, added: 1, removed: 0, testAdded: 0, testRemoved: 0 },
        };
        expect(await linesSince(dir, 'HEAD', undefined, await load(dir))).toEqual(expected);
        run('add', '-A');
        run('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'x');
        expect(await linesSince(dir, 'HEAD~1', 'HEAD', await load(dir, 'HEAD'))).toEqual(expected);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    });
  });
}

describe('tablesInSql', () => {
  it('leaves out CTEs, comments and strings', () => {
    const sql = "WITH users AS (SELECT 1), b AS (SELECT 2) SELECT 'from x' FROM users JOIN b ON true -- join follows";
    expect(tablesInSql(sql).tables.filter((t) => t !== 'true')).toEqual([]);
  });
  it('ignores text that is no SQL', () => {
    expect(tablesInSql('A message from users').tables).toEqual([]);
  });
});

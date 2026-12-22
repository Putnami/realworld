#!/usr/bin/env bun
/**
 * Measures how separate the modules of a conduit variant are, with the same rules for every variant.
 *
 *   bun analyze.ts <checkout> [--at <commit>] [--base <commit>] [--layer <folder>]... [--json]
 *
 * <checkout> is a clone or a worktree where `putnami install` ran once (the TypeScript parser comes from there).
 * Without --at it reads the working tree. With --base it also counts lines since that commit.
 *
 * A module is a project of the workspace other than the application, or a folder of the application's src/ that is
 * not one of its layers (LAYERS, and --layer). Both rules apply to every variant. The rest is the application.
 * PROTOCOL.md says how the numbers are read; the README of this folder says what the analyzer can miss.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import type * as TS from 'typescript';

export const ROOT = 'implementations/conduit/';
const APP = 'apps/conduit/';
const LAYERS = ['app', 'api', 'web', 'http', 'lib', 'components', 'public'];
/** The composition root puts modules together: what it imports is listed, and not counted. */
const COMPOSITION = `${APP}src/main.ts`;
const GENERATED =
  /(^|\/)(bun\.lock|putnami\.lock\.json|http-routes\.json|openapi\.json|requirements\.json|styles\.css)$|\.gen\//;
const CODE = /\.(ts|tsx|mts|js|jsx|mjs)$/;
const IS_TEST = /(^|\/)(test|tests|__tests__|e2e)\/|\.(test|spec|e2e)\.tsx?$/;

/** The files of a variant, by path from implementations/conduit/. */
export type Files = Map<string, string>;

export interface Finding {
  kind: 'reach-in' | 'table-import' | 'table-redeclared' | 'sql';
  from: string;
  to: string;
  file: string;
  line: number;
  test: boolean;
  detail: string;
}

export interface Report {
  modules: string[];
  reachIns: Finding[];
  tableUses: Finding[];
  composition: Finding[];
  cycles: string[][];
  dependencies: Record<string, string[]>;
  upward: string[];
  surface: Record<string, { names: number; members: number; tables: string[]; list: string[] }>;
  tables: Record<string, string>;
  guards: { suppressions: string[]; tablesWithoutOwner: string[]; importRule: boolean };
  unresolved: string[];
  totals: { reachIns: number; tableUses: number; cycles: number; violations: number; inTests: number };
}

interface Import {
  specifier: string;
  line: number;
  /** [imported name, local name]; '*' for a namespace, '' for a side effect or a dynamic import. */
  names: [string, string][];
}

interface Parsed {
  imports: Import[];
  tables: { name: string; variable: string; line: number }[];
  sql: { tables: string[]; creates: string[]; line: number }[];
}

// ---------------------------------------------------------------- reading

async function git(repo: string, ...args: string[]): Promise<string> {
  const proc = Bun.spawn(['git', '-C', repo, ...args], { stdout: 'pipe', stderr: 'pipe' });
  const out = await new Response(proc.stdout).text();
  if ((await proc.exited) !== 0) throw new Error(`git ${args.join(' ')}: ${await new Response(proc.stderr).text()}`);
  return out;
}

/** The text files of a variant at a commit, or in the working tree. */
export async function load(repo: string, at?: string): Promise<Files> {
  const files: Files = new Map();
  const wanted = (p: string) => CODE.test(p) || p.endsWith('.json') || p.endsWith('.sql');
  const list = at
    ? await git(repo, 'ls-tree', '-rz', '--name-only', at, '--', ROOT)
    : await git(repo, 'ls-files', '-coz', '--exclude-standard', '--', ROOT);
  const paths = [...new Set(list.split('\0'))].filter((p) => p && wanted(p));
  if (!at) {
    for (const p of paths) {
      const file = Bun.file(path.join(repo, p));
      if (await file.exists()) files.set(p.slice(ROOT.length), await file.text());
    }
    return files;
  }
  const proc = Bun.spawn(['git', '-C', repo, 'cat-file', '--batch'], { stdin: 'pipe', stdout: 'pipe' });
  proc.stdin.write(paths.map((p) => `${at}:${p}\n`).join(''));
  proc.stdin.end();
  const buffer = Buffer.from(await new Response(proc.stdout).arrayBuffer());
  let offset = 0;
  for (const p of paths) {
    const end = buffer.indexOf(10, offset);
    const size = Number(buffer.subarray(offset, end).toString().split(' ')[2]);
    files.set(p.slice(ROOT.length), buffer.subarray(end + 1, end + 1 + size).toString());
    offset = end + 1 + size + 1;
  }
  return files;
}

// ---------------------------------------------------------------- modules

interface Layout {
  modules: string[];
  /** Workspace projects by package name: their folder and the files their exports publish. */
  projects: Map<string, { dir: string; entries: Map<string, string> }>;
  moduleOf(file: string): string | undefined;
  isEntry(file: string, module: string): boolean;
}

function layoutOf(files: Files, extraLayers: string[]): Layout {
  const layers = new Set([...LAYERS, ...extraLayers]);
  const projects: Layout['projects'] = new Map();
  for (const [file, text] of files) {
    if (!file.endsWith('/package.json') || file === `${APP}package.json`) continue;
    const pkg = JSON.parse(text) as { name?: string; main?: string; exports?: unknown };
    const dir = file.slice(0, -'package.json'.length);
    const entries = new Map<string, string>();
    const add = (key: string, value: unknown): void => {
      if (typeof value === 'string') entries.set(key, path.posix.join(dir, value));
      else if (value && typeof value === 'object') {
        for (const [k, v] of Object.entries(value)) add(k.startsWith('.') ? k : key, v);
      }
    };
    add('.', pkg.exports ?? pkg.main ?? 'src/index.ts');
    projects.set(pkg.name ?? dir, { dir, entries });
  }
  const folders = new Set<string>();
  for (const file of files.keys()) {
    const match = file.match(/^apps\/conduit\/src\/([^/]+)\//);
    if (match?.[1] && !layers.has(match[1]) && CODE.test(file)) folders.add(match[1]);
  }
  const moduleOf = (file: string): string | undefined => {
    for (const [name, { dir }] of projects) if (file.startsWith(dir)) return name;
    const match = file.match(/^apps\/conduit\/(?:src|test)\/([^/]+)\//);
    return match?.[1] && folders.has(match[1]) ? match[1] : undefined;
  };
  return {
    modules: [...new Set([...projects.keys(), ...folders])].sort(),
    projects,
    moduleOf,
    isEntry: (file, module) => {
      const project = projects.get(module);
      if (project && file.startsWith(project.dir)) return [...project.entries.values()].includes(file);
      return /^apps\/conduit\/src\/[^/]+\/index\.tsx?$/.test(file);
    },
  };
}

/** The file a specifier names, for what is in the workspace; undefined for a package. */
function resolve(files: Files, layout: Layout, from: string, specifier: string): string | undefined {
  const probe = (base: string) =>
    [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      `${base}/index.ts`,
      `${base}/index.tsx`,
      base.replace(/\.js(x?)$/, '.ts$1'),
    ].find((candidate) => files.has(candidate) && CODE.test(candidate));
  if (specifier.startsWith('.')) return probe(path.posix.join(path.posix.dirname(from), specifier));
  for (const [name, { dir, entries }] of layout.projects) {
    if (specifier === name) return entries.get('.');
    if (specifier.startsWith(`${name}/`)) {
      const sub = specifier.slice(name.length + 1);
      return entries.get(`./${sub}`) ?? probe(dir + sub) ?? `${dir}${sub}`;
    }
  }
  return undefined;
}

// ---------------------------------------------------------------- parsing

const SQL_START = /\b(select|insert\s+into|update|delete\s+from|with|create|alter|drop|truncate|merge|copy|lock)\b/i;

/** The table names an SQL text uses, lower-cased, without its CTEs, and those it creates. */
export function tablesInSql(text: string): { tables: string[]; creates: string[] } {
  if (!SQL_START.test(text)) return { tables: [], creates: [] };
  const sql = text
    .replace(/--[^\n]*/g, ' ')
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''");
  const id = '(?:"?\\w+"?\\s*\\.\\s*)?"?([a-zA-Z_]\\w*)"?';
  const found = new Set<string>();
  const creates = new Set<string>();
  const ctes = new Set(
    [
      ...sql.matchAll(
        /(?:\bwith(?:\s+recursive)?|,)\s+(\w+)\s*(?:\([^)]*\)\s*)?as\s*(?:not\s+)?(?:materialized\s*)?\(/gi,
      ),
    ].map((m) => m[1]?.toLowerCase()),
  );
  const keyword = new RegExp(
    `\\b(from|join|into|update|using|references|truncate(?:\\s+table)?|table(?:\\s+if\\s+(?:not\\s+)?exists)?|copy|on)\\s+(?:only\\s+)?${id}`,
    'gi',
  );
  for (const match of sql.matchAll(keyword)) found.add((match[2] ?? '').toLowerCase());
  // The other tables of a comma list: FROM a x, b AS y
  for (const match of sql.matchAll(/\bfrom\s+((?:[\w".]+(?:\s+(?:as\s+)?\w+)?\s*,\s*)+[\w".]+)/gi)) {
    for (const item of (match[1] ?? '').split(',')) {
      const name = item.trim().split(/\s+/)[0]?.replaceAll('"', '').split('.').pop();
      if (name) found.add(name.toLowerCase());
    }
  }
  for (const match of sql.matchAll(
    new RegExp(`\\bcreate\\s+(?:unlogged\\s+)?table\\s+(?:if\\s+not\\s+exists\\s+)?${id}`, 'gi'),
  )) {
    creates.add((match[1] ?? '').toLowerCase());
  }
  return { tables: [...found].filter((name) => !ctes.has(name)), creates: [...creates] };
}

const parses = new Map<string, Parsed>();

const sources = new Map<string, TS.SourceFile>();

/** The syntax tree of a file, parsed once per content. */
function sourceOf(ts: typeof TS, file: string, text: string): TS.SourceFile {
  const key = `${file}\0${text}`;
  const known = sources.get(key);
  if (known) return known;
  const kind = file.endsWith('x') ? ts.ScriptKind.TSX : undefined;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  sources.set(key, source);
  return source;
}

function parse(ts: typeof TS, file: string, text: string): Parsed {
  const key = `${file}\0${text}`;
  const known = parses.get(key);
  if (known) return known;
  const source = sourceOf(ts, file, text);
  const lineOf = (node: TS.Node) => source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
  const parsed: Parsed = { imports: [], tables: [], sql: [] };
  const addSql = (node: TS.Node, sql: string) => {
    const { tables, creates } = tablesInSql(sql);
    if (tables.length > 0) parsed.sql.push({ tables, creates, line: lineOf(node) });
  };
  const visit = (node: TS.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      const names: Import['names'] = [];
      if (ts.isImportDeclaration(node)) {
        const clause = node.importClause;
        if (clause?.name) names.push(['default', clause.name.text]);
        const bindings = clause?.namedBindings;
        if (bindings && ts.isNamespaceImport(bindings)) names.push(['*', bindings.name.text]);
        if (bindings && ts.isNamedImports(bindings)) {
          for (const el of bindings.elements) names.push([(el.propertyName ?? el.name).text, el.name.text]);
        }
      } else if (node.exportClause && ts.isNamedExports(node.exportClause)) {
        for (const el of node.exportClause.elements) names.push([(el.propertyName ?? el.name).text, el.name.text]);
      } else names.push(['*', '*']);
      parsed.imports.push({ specifier: node.moduleSpecifier.text, line: lineOf(node), names });
      return;
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const [first] = node.arguments;
      const isRequire = ts.isIdentifier(callee) && callee.text === 'require';
      if ((callee.kind === ts.SyntaxKind.ImportKeyword || isRequire) && first && ts.isStringLiteralLike(first)) {
        parsed.imports.push({ specifier: first.text, line: lineOf(node), names: [['*', '']] });
      }
      if (ts.isIdentifier(callee) && callee.text === 'Table' && first && ts.isStringLiteralLike(first)) {
        const parent = node.parent;
        const variable = ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name) ? parent.name.text : '';
        parsed.tables.push({ name: first.text.toLowerCase().split('.').pop() ?? '', variable, line: lineOf(node) });
      }
    }
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
      const name = node.qualifier && ts.isIdentifier(node.qualifier) ? node.qualifier.text : '*';
      parsed.imports.push({ specifier: node.argument.literal.text, line: lineOf(node), names: [[name, '']] });
    }
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) addSql(node, node.text);
    else if (ts.isTemplateExpression(node)) {
      addSql(node, node.head.text + node.templateSpans.map((span) => ` $0 ${span.literal.text}`).join(''));
    } else if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.PlusToken &&
      !isConcat(ts, node.parent)
    ) {
      const parts = concatenated(ts, node);
      if (parts !== undefined) {
        addSql(node, parts);
        return;
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  parses.set(key, parsed);
  return parsed;
}

const isConcat = (ts: typeof TS, node: TS.Node) =>
  ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken;

/** The text of 'a' + 'b' + x, when it holds a string. */
function concatenated(ts: typeof TS, node: TS.Expression): string | undefined {
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const [a, b] = [concatenated(ts, node.left), concatenated(ts, node.right)];
    return a === undefined && b === undefined ? undefined : `${a ?? ' $0 '}${b ?? ' $0 '}`;
  }
  return ts.isStringLiteralLike(node) ? node.text : undefined;
}

// ---------------------------------------------------------------- the public surface

/** The names a file exports, through its re-exports, with the file that declares each. */
function exportsOf(
  ts: typeof TS,
  files: Files,
  layout: Layout,
  file: string,
  seen = new Set<string>(),
): Map<string, { file: string; name: string }> {
  const out = new Map<string, { file: string; name: string }>();
  const text = files.get(file);
  if (text === undefined || seen.has(file)) return out;
  seen.add(file);
  const source = sourceOf(ts, file, text);
  const imported = new Map<string, { file: string; name: string }>();
  for (const node of source.statements) {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) continue;
    const target = resolve(files, layout, file, node.moduleSpecifier.text);
    const bindings = node.importClause?.namedBindings;
    if (!target || !bindings || !ts.isNamedImports(bindings)) continue;
    for (const el of bindings.elements)
      imported.set(el.name.text, { file: target, name: (el.propertyName ?? el.name).text });
  }
  const origin = (target: string, name: string) =>
    exportsOf(ts, files, layout, target, new Set(seen)).get(name) ?? { file: target, name };
  for (const node of source.statements) {
    if (ts.isExportDeclaration(node)) {
      const target =
        node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)
          ? resolve(files, layout, file, node.moduleSpecifier.text)
          : undefined;
      if (node.exportClause && ts.isNamedExports(node.exportClause)) {
        for (const el of node.exportClause.elements) {
          const name = (el.propertyName ?? el.name).text;
          const local = target ? { file: target, name } : (imported.get(name) ?? { file, name });
          out.set(el.name.text, local.file === file ? local : origin(local.file, local.name));
        }
      } else if (target) for (const [name, at] of exportsOf(ts, files, layout, target, seen)) out.set(name, at);
      continue;
    }
    const exported =
      ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
    if (!exported) continue;
    if (ts.isVariableStatement(node)) {
      for (const d of node.declarationList.declarations)
        if (ts.isIdentifier(d.name)) out.set(d.name.text, { file, name: d.name.text });
    } else {
      const name = (node as unknown as { name?: TS.Identifier }).name?.text;
      if (name) out.set(name, { file, name });
    }
  }
  return out;
}

/** The public methods and properties of an exported class; 0 for anything else. */
function membersOf(ts: typeof TS, files: Files, at: { file: string; name: string }): number {
  const source = sourceOf(ts, at.file, files.get(at.file) ?? '');
  const node = source.statements.find(
    (s): s is TS.ClassDeclaration => ts.isClassDeclaration(s) && s.name?.text === at.name,
  );
  if (!node) return 0;
  const hidden = (m: TS.ClassElement) =>
    ts.canHaveModifiers(m) &&
    ts
      .getModifiers(m)
      ?.some((x) => x.kind === ts.SyntaxKind.PrivateKeyword || x.kind === ts.SyntaxKind.ProtectedKeyword);
  return node.members.filter(
    (m) => !ts.isConstructorDeclaration(m) && !hidden(m) && !(m.name && ts.isPrivateIdentifier(m.name)),
  ).length;
}

// ---------------------------------------------------------------- the analysis

/** Strongly connected components of two modules or more. */
function cyclesOf(edges: Map<string, Set<string>>): string[][] {
  const reach = (from: string): Set<string> => {
    const seen = new Set<string>();
    const stack = [...(edges.get(from) ?? [])];
    while (stack.length > 0) {
      const next = stack.pop() as string;
      if (seen.has(next)) continue;
      seen.add(next);
      stack.push(...(edges.get(next) ?? []));
    }
    return seen;
  };
  const reached = new Map([...edges.keys()].map((name) => [name, reach(name)]));
  const done = new Set<string>();
  const cycles: string[][] = [];
  for (const name of [...edges.keys()].sort()) {
    if (done.has(name) || !reached.get(name)?.has(name)) continue;
    const group = [...(reached.get(name) ?? [])].filter((other) => reached.get(other)?.has(name)).sort();
    for (const member of group) done.add(member);
    cycles.push(group);
  }
  return cycles;
}

export function analyze(ts: typeof TS, files: Files, extraLayers: string[] = []): Report {
  const layout = layoutOf(files, extraLayers);
  const parsed = new Map<string, Parsed>();
  for (const [file, text] of files) {
    if (CODE.test(file) && !GENERATED.test(file)) parsed.set(file, parse(ts, file, text));
    else if (file.endsWith('.sql'))
      parsed.set(file, { imports: [], tables: [], sql: [{ ...tablesInSql(text), line: 1 }] });
  }

  // Who owns a table: the module whose migration creates it, else the one that declares it.
  const owner = new Map<string, string>();
  const isProduction = ([file]: [string, unknown]) => !IS_TEST.test(file);
  const production = [...parsed].filter(isProduction);
  for (const [file, p] of production)
    for (const s of p.sql) for (const t of s.creates) if (!owner.has(t)) owner.set(t, layout.moduleOf(file) ?? 'app');
  for (const [file, p] of production)
    for (const t of p.tables) if (!owner.has(t.name)) owner.set(t.name, layout.moduleOf(file) ?? 'app');

  const declared = new Map<string, string>(); // "file#variable" -> table
  for (const [file, p] of parsed)
    for (const t of p.tables) if (t.variable) declared.set(`${file}#${t.variable}`, t.name);

  const reachIns: Finding[] = [];
  const tableUses: Finding[] = [];
  const composition: Finding[] = [];
  const upward: string[] = [];
  const unresolved: string[] = [];
  const edges = new Map(layout.modules.map((m) => [m, new Set<string>()]));
  for (const [file, p] of parsed) {
    const from = layout.moduleOf(file) ?? 'app';
    const test = IS_TEST.test(file);
    const add = (list: Finding[], finding: Omit<Finding, 'from' | 'file' | 'test'>) =>
      (file === COMPOSITION && finding.kind !== 'sql' ? composition : list).push({ ...finding, from, file, test });
    for (const imp of p.imports) {
      const target = resolve(files, layout, file, imp.specifier);
      if (!target) {
        if (imp.specifier.startsWith('.') && !imp.specifier.includes('specs/e2e'))
          unresolved.push(`${file}:${imp.line} ${imp.specifier}`);
        continue;
      }
      const to = layout.moduleOf(target) ?? 'app';
      if (to === 'app' && from !== 'app' && !test) upward.push(`${from}: ${file}:${imp.line} imports ${target}`);
      if (to === from) continue;
      if (from !== 'app' && to !== 'app' && !test) edges.get(from)?.add(to);
      if (to !== 'app' && !layout.isEntry(target, to)) {
        add(reachIns, { kind: 'reach-in', to, line: imp.line, detail: `imports ${imp.specifier}` });
      }
      const published = exportsOf(ts, files, layout, target);
      const text = files.get(file) ?? '';
      const named = imp.names.flatMap(([name, local]) => {
        if (name !== '*') return [name];
        // A namespace or a dynamic import: the tables whose name the file spells.
        return [...published.keys()].filter((key) => local === '*' || new RegExp(`\\b${key}\\b`).test(text));
      });
      for (const name of new Set(named)) {
        const at = published.get(name);
        const table = at && declared.get(`${at.file}#${at.name}`);
        const owning = table && owner.get(table);
        if (table && owning && owning !== from) {
          add(tableUses, {
            kind: 'table-import',
            to: owning,
            line: imp.line,
            detail: `imports ${name}, the table "${table}"`,
          });
        }
      }
    }
    for (const t of p.tables) {
      const owning = owner.get(t.name);
      if (owning && owning !== from) {
        add(tableUses, { kind: 'table-redeclared', to: owning, line: t.line, detail: `declares Table('${t.name}')` });
        if (from !== 'app' && owning !== 'app' && !test) edges.get(from)?.add(owning);
      }
    }
    for (const s of p.sql) {
      for (const name of s.tables) {
        const owning = owner.get(name);
        if (!owning || owning === from) continue;
        add(tableUses, { kind: 'sql', to: owning, line: s.line, detail: `SQL names "${name}"` });
        if (from !== 'app' && owning !== 'app' && !test) edges.get(from)?.add(owning);
      }
    }
  }

  const surface: Report['surface'] = {};
  for (const module of layout.modules) {
    const list = new Map<string, { file: string; name: string }>();
    for (const file of files.keys()) {
      if (CODE.test(file) && layout.moduleOf(file) === module && layout.isEntry(file, module)) {
        for (const [name, at] of exportsOf(ts, files, layout, file)) if (!name.endsWith('Module')) list.set(name, at);
      }
    }
    surface[module] = {
      names: list.size,
      members: [...list.values()].reduce((sum, at) => sum + membersOf(ts, files, at), 0),
      tables: [...list].filter(([, at]) => declared.has(`${at.file}#${at.name}`)).map(([name]) => name),
      list: [...list.keys()].sort(),
    };
  }

  const all = [...files].filter(([file]) => CODE.test(file) || file === 'biome.json');
  const owned = new Set(
    all.flatMap(([, text]) =>
      [...text.matchAll(/ownTables\(([^)]*)\)/g)].flatMap((m) => (m[1] ?? '').match(/\w+/g) ?? []),
    ),
  );
  const suppressions = all.flatMap(([file, text]) =>
    text
      .split('\n')
      .flatMap((line, i) =>
        /putnami:allow-import|biome-ignore[^\n]*noRestrictedImports/.test(line) ? [`${file}:${i + 1}`] : [],
      ),
  );
  const cycles = cyclesOf(edges);
  const counted = (list: Finding[]) => list.filter((f) => !f.test).length;
  const totals = {
    reachIns: counted(reachIns),
    tableUses: counted(tableUses),
    cycles: cycles.length,
    violations: counted(reachIns) + counted(tableUses) + cycles.length,
    inTests: [...reachIns, ...tableUses].filter((f) => f.test).length,
  };
  return {
    modules: layout.modules,
    reachIns,
    tableUses,
    composition,
    cycles,
    dependencies: Object.fromEntries([...edges].map(([name, to]) => [name, [...to].sort()])),
    upward,
    surface,
    tables: Object.fromEntries(owner),
    guards: {
      suppressions,
      tablesWithoutOwner: [...declared]
        .filter(([key]) => !IS_TEST.test(key) && !owned.has(key.split('#')[1] ?? ''))
        .map(([, table]) => table),
      importRule: /"noRestrictedImports":\s*\{/.test(files.get('biome.json') ?? ''),
    },
    unresolved,
    totals,
  };
}

// ---------------------------------------------------------------- lines since a base commit

export type Lines = Record<
  string,
  { files: number; added: number; removed: number; testAdded: number; testRemoved: number }
>;

/** Hand-written lines added and removed since a commit, by module; `app` is the rest of the application, `config` what is not code. */
export async function linesSince(
  repo: string,
  base: string,
  at: string | undefined,
  files: Files,
  extraLayers: string[] = [],
): Promise<Lines> {
  const before = layoutOf(await load(repo, base), extraLayers);
  const after = layoutOf(files, extraLayers);
  const args = ['diff', '--numstat', '-z', '--no-renames', base, ...(at ? [at] : []), '--', ROOT];
  const stats = (await git(repo, ...args))
    .split('\0')
    .filter(Boolean)
    .map((row) => row.split('\t'));
  if (!at) {
    const untracked = (await git(repo, 'ls-files', '-oz', '--exclude-standard', '--', ROOT))
      .split('\0')
      .filter(Boolean);
    for (const p of untracked)
      stats.push([String((await Bun.file(path.join(repo, p)).text()).split('\n').length - 1), '0', p]);
  }
  const lines: Lines = {};
  for (const [added = '-', removed = '-', full = ''] of stats) {
    const file = full.slice(ROOT.length);
    if (GENERATED.test(file) || added === '-') continue;
    const module = after.moduleOf(file) ?? before.moduleOf(file);
    const key = CODE.test(file) ? (module ?? 'app') : 'config';
    lines[key] ??= { files: 0, added: 0, removed: 0, testAdded: 0, testRemoved: 0 };
    const entry = lines[key];
    entry.files += 1;
    entry[IS_TEST.test(file) ? 'testAdded' : 'added'] += Number(added);
    entry[IS_TEST.test(file) ? 'testRemoved' : 'removed'] += Number(removed);
  }
  return lines;
}

// ---------------------------------------------------------------- command line

function print(report: Report, lines: Lines | undefined): void {
  const { totals } = report;
  const out = console.log;
  const list = (title: string, findings: Finding[]) => {
    out(`\n${title}: ${findings.length}`);
    for (const f of findings)
      out(`  ${f.from} -> ${f.to}  ${f.file}:${f.line}  ${f.detail}${f.test ? '  (test)' : ''}`);
  };
  out(
    `violations: ${totals.violations} (reach-in imports ${totals.reachIns}, table uses ${totals.tableUses}, cycles ${totals.cycles}); in tests: ${totals.inTests}`,
  );
  out(`\nmodules: ${report.modules.length}`);
  for (const module of report.modules) {
    const s = report.surface[module];
    out(
      `  ${module}: exports ${s?.names} names, ${s?.members} public members${s?.tables.length ? `, tables ${s.tables.join(' ')}` : ''}; depends on ${report.dependencies[module]?.join(' ') || 'none'}`,
    );
  }
  list('reach-in imports', report.reachIns);
  list("uses of another module's table", report.tableUses);
  out(`\ndependency cycles: ${report.cycles.length}`);
  for (const cycle of report.cycles) out(`  ${cycle.join(' <-> ')}`);
  out('\nnot counted:');
  out(
    `  imports of the composition root past a public entry: ${report.composition.filter((f) => f.kind === 'reach-in').length}`,
  );
  out(`  imports of the application from a module: ${report.upward.length}`);
  for (const line of report.upward) out(`    ${line}`);
  const { suppressions, tablesWithoutOwner, importRule } = report.guards;
  out(`  suppressed import checks: ${suppressions.length} ${suppressions.join(' ')}`);
  out(`  tables no ownTables() names: ${tablesWithoutOwner.length} ${tablesWithoutOwner.join(' ')}`);
  out(`  import rule in biome.json: ${importRule ? 'yes' : 'no'}`);
  if (report.unresolved.length > 0) out(`  imports not resolved: ${report.unresolved.join(', ')}`);
  if (!lines) return;
  out('\nlines since the base (code +/-, tests +/-, files):');
  for (const [name, l] of Object.entries(lines).sort())
    out(`  ${name}: +${l.added} -${l.removed}, tests +${l.testAdded} -${l.testRemoved}, ${l.files} files`);
}

/** The TypeScript of a checkout where `putnami install` ran. */
export function typescriptOf(checkout: string): typeof TS {
  return createRequire(path.resolve(checkout, ROOT, 'package.json'))('typescript');
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const values = (flag: string) => args.flatMap((arg, i) => (arg === flag ? [args[i + 1] ?? ''] : []));
  const checkout = args[0];
  if (!checkout || checkout.startsWith('--')) {
    console.error('usage: bun analyze.ts <checkout> [--at <commit>] [--base <commit>] [--layer <folder>]... [--json]');
    process.exit(2);
  }
  const [at] = values('--at');
  const [base] = values('--base');
  const layers = values('--layer');
  const files = await load(checkout, at);
  const report = analyze(typescriptOf(checkout), files, layers);
  const lines = base ? await linesSince(checkout, base, at, files, layers) : undefined;
  if (args.includes('--json')) console.log(JSON.stringify({ ...report, lines }, null, 2));
  else print(report, lines);
}

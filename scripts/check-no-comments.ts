import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { parseSync } from 'oxc-parser';

const roots = ['src', 'content', 'scripts', 'tests', 'vite.config.ts', 'playwright.config.ts'];

function collect(path: string, out: string[]): void {
  const stat = statSync(path, { throwIfNoEntry: false });
  if (!stat) return;
  if (stat.isDirectory()) {
    for (const name of readdirSync(path)) collect(join(path, name), out);
  } else if (/\.(ts|js|mjs|cjs)$/.test(path)) {
    out.push(path);
  }
}

const files: string[] = [];
for (const root of roots) collect(root, files);

const problems: string[] = [];
for (const file of files) {
  const code = readFileSync(file, 'utf8');
  const result = parseSync(file, code);
  for (const error of result.errors) problems.push(`${file}: 構文エラー: ${error.message}`);
  for (const comment of result.comments) {
    const line = code.slice(0, comment.start).split('\n').length;
    problems.push(`${file}:${line}: コメントがある。コメントは書かない（AGENTS.md）。意図はコードの名前で表すか、docs/ に書く`);
  }
}

if (problems.length > 0) {
  for (const p of problems) console.error(p);
  process.exit(1);
}
console.log(`コメントの検査: 問題なし（${files.length} ファイル）`);

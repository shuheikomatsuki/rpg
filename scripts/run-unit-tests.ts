import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function collect(path: string, out: string[]): void {
  const stat = statSync(path, { throwIfNoEntry: false });
  if (!stat) return;
  if (stat.isDirectory()) for (const name of readdirSync(path)) collect(join(path, name), out);
  else if (path.endsWith('.test.ts')) out.push(path);
}

const files: string[] = [];
collect('tests/unit', files);
if (files.length === 0) {
  console.log('ユニットテスト: 対象なし');
  process.exit(0);
}
const result = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' });
process.exit(result.status ?? 1);

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const debugMarker = '__game';

function contents(dir: string): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (path: string) => {
    const stat = statSync(path, { throwIfNoEntry: false });
    if (!stat) return;
    if (stat.isDirectory()) for (const name of readdirSync(path)) walk(join(path, name));
    else if (/\.(js|html)$/.test(path)) out.set(path, readFileSync(path, 'utf8'));
  };
  walk(dir);
  return out;
}

const production = contents('dist');
const preview = contents('dist-preview');
const problems: string[] = [];
if (production.size === 0) problems.push('dist/ に本番用のビルドがない。先に pnpm build:production を実行する');
if (preview.size === 0) problems.push('dist-preview/ にプレビュー用のビルドがない。先に pnpm build:preview を実行する');
for (const [file, text] of production) {
  if (text.includes(debugMarker)) problems.push(`${file}: 本番用のビルドにデバッグ用の機能（${debugMarker}）が含まれている。デバッグ用のコードは src/debug/ に置き、src/main.ts の MODE 判定の中からだけ読み込む`);
}
if (preview.size > 0 && ![...preview.values()].some((t) => t.includes(debugMarker))) {
  problems.push(`プレビュー用のビルドにデバッグ用の機能（${debugMarker}）が見つからない。この検査の目印が変わった可能性がある`);
}

if (problems.length > 0) {
  for (const p of problems) console.error(`- ${p}`);
  process.exit(1);
}
console.log('本番用ビルドの検査: デバッグ用の機能は含まれていない');

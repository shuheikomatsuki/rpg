import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

interface PerfResult {
  readonly scene: string;
  readonly cpuSlowdown: number;
  readonly drawCalls: number;
  readonly triangles: number;
  readonly p95FrameMs: number;
  readonly budgets: { readonly drawCalls: number; readonly p95FrameMs: number };
}

function isPerfResult(value: unknown): value is PerfResult {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v['scene'] === 'string' && typeof v['drawCalls'] === 'number' && typeof v['p95FrameMs'] === 'number';
}

const lines: string[] = ['## 検証の結果', ''];
const perfDir = 'artifacts/perf';
if (statSync(perfDir, { throwIfNoEntry: false })?.isDirectory()) {
  lines.push('### 性能', '', '| 場面 | CPU | 描画回数（上限） | 三角形 | 処理時間 p95（上限） |', '|---|---|---|---|---|');
  for (const name of readdirSync(perfDir).toSorted()) {
    const data: unknown = JSON.parse(readFileSync(join(perfDir, name), 'utf8'));
    if (!isPerfResult(data)) continue;
    lines.push(`| ${data.scene} | 1/${data.cpuSlowdown} | ${data.drawCalls}（${data.budgets.drawCalls}） | ${data.triangles} | ${data.p95FrameMs} ms（${data.budgets.p95FrameMs} ms） |`);
  }
  lines.push('');
} else {
  lines.push('性能の検査は実行されていない（ドキュメントだけの変更など）。', '');
}
lines.push('スクリーンショットの差分、テストの詳細、マップの全体図は、この実行の成果物（Artifacts）からダウンロードできる。');
console.log(lines.join('\n'));

# 見た目比較の試作（2D / 2.5D）

同じマップ・同じ仮素材を、2D と 2.5D で描いて見比べるための試作。どちらも Three.js で描画し、ゲームの処理（`src/game/`）は共通。

## 動かし方

Node.js と pnpm の版は [docs/tech.md](../../docs/tech.md) を参照。

```bash
pnpm install
pnpm dev
```

表示されたURLをブラウザで開く。

| 操作 | 内容 |
|---|---|
| 矢印キー / WASD | 移動 |
| V | 2D / 2.5D の切り替え |
| N | 昼 / 夜 の切り替え |

URLに `?view=25d` を付けると 2.5D、`?night=1` を付けると夜の状態で始まる。

## 構成

| 場所 | 内容 |
|---|---|
| `src/game/` | マス目のマップデータ、当たり判定、プレイヤー移動（描画に依存しない） |
| `src/render/flatRenderer.ts` | 2D の描画 |
| `src/render/depthRenderer.ts` | 2.5D の描画 |
| `src/render/textures.ts` | 仮素材（プログラムで生成するドット絵風の画像） |

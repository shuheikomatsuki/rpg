# 技術

> 関連: [roadmap.md](roadmap.md) / [save.md](save.md) / [art-style.md](art-style.md) / [open-questions.md](open-questions.md)

## 確定

- まずブラウザで動くものとして作る。
- 言語は TypeScript とする。
- 実装は Claude Code などのAIに任せ、手作業での編集は基本的に行わない。
- 将来、必要になれば Godot などへ移行（AIによる移植）する可能性を残す。

## 候補

- 2D の場合の描画・ゲーム基盤: Phaser
- 2.5D の場合の描画: Three.js
- 開発・ビルドツール: Vite
- マップエディタ: Tiled

## 未決定事項

- 描画・ゲーム基盤のライブラリ（2D / 2.5D の決定と連動。[art-style.md](art-style.md)）
- UI（メニュー・会話）をゲーム画面の中に描くか、HTMLで重ねるか
- 公開先（ホスティング）
- サーバー保存の実現方法（[save.md](save.md)）

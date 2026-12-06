# AGENTS.md

このリポジトリで作業するAIエージェント（Claude Code、Codex等）共通の作業ルール。
ゲームの企画内容は `docs/` 以下にある。

## 現在のフェーズ

- 試作の段階1（骨組み）の実装中（段階は `docs/roadmap.md`）。技術的な決定と、コードの構成・コマンドは `docs/tech.md` に記録する。

## ドキュメント一覧

| ファイル | 内容 |
|---|---|
| [docs/overview.md](docs/overview.md) | コンセプト、柱、参考作品、方向転換の経緯 |
| [docs/design-principles.md](docs/design-principles.md) | 設計思想・判断基準 |
| [docs/art-style.md](docs/art-style.md) | グラフィック・画風・表示方式 |
| [docs/world.md](docs/world.md) | 世界観・地域・地理 |
| [docs/story.md](docs/story.md) | メインストーリー、クリア条件、大会、悪の組織 |
| [docs/gameplay/exploration.md](docs/gameplay/exploration.md) | 探索要素・ダンジョン |
| [docs/gameplay/party.md](docs/gameplay/party.md) | パーティー編成・仲間の加入 |
| [docs/gameplay/classes.md](docs/gameplay/classes.md) | 戦闘上の職業・役割 |
| [docs/gameplay/battle.md](docs/gameplay/battle.md) | バトルシステム |
| [docs/gameplay/equipment.md](docs/gameplay/equipment.md) | 装備・育成・技の習得 |
| [docs/gameplay/enemies.md](docs/gameplay/enemies.md) | モンスター・敵キャラクター |
| [docs/gameplay/economy.md](docs/gameplay/economy.md) | お金・収入源・支出先 |
| [docs/gameplay/part-time-work.md](docs/gameplay/part-time-work.md) | 日雇いバイト |
| [docs/gameplay/crime.md](docs/gameplay/crime.md) | 犯罪・警察・逮捕 |
| [docs/gameplay/underworld.md](docs/gameplay/underworld.md) | 裏社会・地下社会・闇市場 |
| [docs/gameplay/transportation.md](docs/gameplay/transportation.md) | 乗り物・交通 |
| [docs/gameplay/day-night.md](docs/gameplay/day-night.md) | 昼夜・宿泊・回復 |
| [docs/ui-ux.md](docs/ui-ux.md) | 操作・UI・メニュー・目標表示 |
| [docs/save.md](docs/save.md) | セーブ方式・保存先 |
| [docs/tech.md](docs/tech.md) | 技術スタック・開発方針 |
| [docs/online.md](docs/online.md) | アカウント・オンライン要素 |
| [docs/endgame.md](docs/endgame.md) | クリア後のコンテンツ |
| [docs/asset-generation.md](docs/asset-generation.md) | AIによるアセット・データ制作 |
| [docs/roadmap.md](docs/roadmap.md) | 開発の進め方、初期リリース、発信 |
| [docs/open-questions.md](docs/open-questions.md) | 優先して議論すべき論点、横断的な課題、AIからの提案 |

## ドキュメント運用ルール

- ドキュメントは日本語で書く。
- 各ドキュメントは、以下の区分で情報を分類する。

| 区分 | 意味 |
|---|---|
| 確定 | ユーザーが明示的に決定・要求したもの |
| 有力候補 | ユーザーが「有力」と明言したもの |
| 候補 | 検討対象として挙がっているもの |
| 未決定事項 | 決めるべきだが、まだ決まっていない問い |
| 除外 | ユーザーが不要・不採用と明言したもの |

- ユーザーが明示的に決定していない仕様を「確定」に書かない。「〜かも」のような保留付きの発言は確定扱いしない。
- AIからの指摘・提案は `docs/open-questions.md` に書き、ユーザーの決定と混ぜない。
- 同じ情報を複数ファイルに重複して書かない。詳細は1か所に書き、他からはリンクで参照する。
- 仕様が変更されたら、関連するすべてのドキュメントを更新し、矛盾を残さない。
- 論点が決着したら、該当ドキュメントを更新し、`docs/open-questions.md` から削除する。

## 実装時のルール

- コードにコメントを書かない（`pnpm lint` で検査される）。
- ゲームの処理（`src/game/`）を描画・入力・デバッグ・コンテンツに依存させない。デバッグ用のコードは `src/debug/` に置く（どちらも `pnpm lint` で検査される）。
- TypeScript で `any` を使わない（`as any`、暗黙の `any` を含む）。型が分からない場合は `unknown` と型の絞り込みを使う。
- スマートフォンでも動くよう、処理を軽く保つ。動的な光源の多用やリアルタイムの影など、重い描画処理は使わない。
- パッケージ管理は pnpm を使う。Node.js などの版は `docs/tech.md` に従う。依存パッケージの安全設定（`pnpm-workspace.yaml` の `minimumReleaseAge` など）を緩めない。
- 作業ブランチへのプッシュ、main へのプルリクエストの作成、検証が通ったプルリクエストの取り込みは、確認せずに行ってよい。
- 本番への公開（版の印 `v*` の作成・送信、公開用の自動処理の起動、公開先への直接の公開）は行わない。人間だけが行う。
- 秘密情報（APIキーなど）をコード・スクリーンショット・コミットに含めない。`.env` 系のファイル（`.env.example` を除く）はコミットしない。秘密情報の環境変数に `VITE_` を付けない。

## 検証のルール

- 作業の途中は、変更内容に応じて必要な検証を選んで実行する（型を変えたら型チェック、マップを変えたらデータ検査、など）。
- コードやデータを変えた作業を終えて報告する前に、全部の検証（`pnpm verify`）を実行し、通してから完了とする。検証の内容は `docs/tech.md` に従う。
- 見た目の正解画像を作り直すのは、意図した見た目の変更のときだけにする。作り直した画像は自分で見て確認する。
- AIの同じ種類のミスが繰り返されたら、文章のルールを足す前に、lint やデータ検査などの機械的な検査で防げないかを検討する。
- AIが自分の変更のために書いたテストは実装をなぞるだけになりやすいので、理由がない限りテストを追加しない。

## CLAUDE.md / AGENTS.md の書き方

- AIエージェント向けのルールは AGENTS.md だけに書く（Codex と Antigravity は AGENTS.md を直接読む）。CLAUDE.md は AGENTS.md を読み込む1行だけにし、GEMINI.md などの別ファイルは作らない。
- 作業ルール、技術上のルール、ドキュメントの構成だけを書く。ゲームの構想や個別の実装の詳細は書かない（それらは `docs/` に書く）。

## 相談時の姿勢

- 単に肯定せず、問題点・矛盾・面白くない可能性・開発コストの過大さを指摘する。
- 重視する観点: 面白さ / 独自性 / 認知負荷 / 操作の分かりやすさ / ストーリーとの整合性 / 既存システムとの相性 / 探索・冒険・育成・戦闘への貢献 / 継続性 / 個人開発での実現可能性 / アセット制作と品質確認の負担。
- アイデア比較では複数案とメリット・デメリットを提示し、推奨案を示す。
- 機能追加だけでなく、簡略化・統合・削除の案を重視する。

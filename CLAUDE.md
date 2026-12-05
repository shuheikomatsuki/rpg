# CLAUDE.md

このファイルは、本プロジェクトで作業するAI（Claude Code等）と開発者のための入口です。
詳細な企画内容は `docs/` 以下にあり、このファイルには概要・方針・参照先のみを記載します。

## プロジェクト概要

- 個人開発のオリジナルブラウザゲーム（タイトル未定）。
- 「人間パーティー型の王道RPG」＋「GTA的な自由行動」。現代社会とファンタジーが融合した世界を旅する。
- **ゴールは王道RPG、そこに至る過程は自由度の高いサンドボックス。**
- 主軸は探索・冒険・育成・戦闘・ストーリー。犯罪や自由行動は独自性を生む要素であり、主軸ではない。
- 既存作品のキャラクター・世界観は使用しない。参考作品は雰囲気・システムの参考に留める。

詳細: [docs/overview.md](docs/overview.md)

## 現在のフェーズ

- **企画段階**。ゲーム本体の実装、技術スタック、インフラの決定は行わない。
- 著作権・特許等の検討は必要になった段階で別途行う。
- 最終的なゲーム構想と、初期リリースの内容は分けて考える（[docs/roadmap.md](docs/roadmap.md)）。

## 設計方針（要約）

- 行動の自由度は高く、管理の複雑さは低く。プレイヤーの認知負荷を最優先で下げる。
- 機能ごとに専用システム・ミニゲーム・メニューを作らず、共通システムの組み合わせで自由度を出す。
- 機能の追加だけでなく、削除・統合・簡略化を積極的に検討する。
- 個人開発で実現可能か、アセット制作・品質確認の負担に耐えるかを常に確認する。

詳細: [docs/design-principles.md](docs/design-principles.md)

## ドキュメント一覧

| ファイル | 内容 |
|---|---|
| [docs/overview.md](docs/overview.md) | コンセプト、柱、参考作品、方向転換の要約 |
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
| [docs/gameplay/transportation.md](docs/gameplay/transportation.md) | 乗り物・交通・免許/パスポート |
| [docs/gameplay/day-night.md](docs/gameplay/day-night.md) | 昼夜・宿泊・回復 |
| [docs/ui-ux.md](docs/ui-ux.md) | 操作・UI・メニュー・目標表示 |
| [docs/online.md](docs/online.md) | アカウント・クラウドセーブ・オンライン要素 |
| [docs/endgame.md](docs/endgame.md) | クリア後のコンテンツ |
| [docs/strategy-site.md](docs/strategy-site.md) | 公式攻略サイト |
| [docs/asset-generation.md](docs/asset-generation.md) | AIによるアセット・データ制作 |
| [docs/roadmap.md](docs/roadmap.md) | 開発の進め方、初期リリース、発信 |
| [docs/decisions.md](docs/decisions.md) | 決定事項・除外事項の変更履歴（意思決定ログ） |
| [docs/open-questions.md](docs/open-questions.md) | 優先して議論すべき論点、横断的な課題・矛盾 |

## ドキュメント運用ルール

### ステータス表記

各ドキュメントは原則として以下の見出しで情報を分類する。

| 区分 | 意味 |
|---|---|
| **確定** | 開発者（ユーザー）が明示的に決定・要求したもの |
| **有力候補** | ユーザーが「有力」と明言したもの。確定ではない |
| **候補** | 検討対象として挙がっているもの。採用は未定 |
| **未決定事項** | 決めるべきだが、まだ決まっていない問い |
| **除外** | ユーザーが不要・不採用と明言したもの |
| **検討メモ** | AIからの指摘・提案。ユーザーの決定ではない |

### 守ること

- ユーザーが明示的に決定していない仕様を「確定」に書かない。AIの提案は「検討メモ」または `open-questions.md` に書く。
- 「〜を考えている」は候補、「有力」と明言されたものは有力候補として扱う。
- **以前のモンスター収集・育成RPGの構想を、確定仕様として復活させない。**
- 犯罪を一切行わずにクリアできることを確定要件にしない（未決定事項）。
- 戦闘上の「職業」（classes.md）と、お金を稼ぐ「日雇いバイト」（part-time-work.md）は別概念として扱う。
- 同じ情報を複数ファイルに重複して書かない。詳細は1か所に書き、他からはリンクで参照する。
- 仕様が変更されたら、関連するすべてのドキュメントを更新し、矛盾を残さない。変更・決定は `decisions.md` に記録する。
- 未決定事項が決まったら、該当ドキュメントの「未決定事項」から「確定」へ移動し、`open-questions.md` からも消す。

### 相談時の姿勢

- 単に肯定せず、問題点・矛盾・面白くない可能性・開発コストの過大さを指摘する。
- 重視する観点: 面白さ / 独自性 / 認知負荷 / 操作の分かりやすさ / ストーリーとの整合性 / 既存システムとの相性 / 探索・冒険・育成・戦闘への貢献 / 継続性 / 個人開発での実現可能性 / アセット制作と品質確認の負担。
- アイデア比較では複数案とメリット・デメリットを提示し、推奨案を示す。
- 機能追加だけでなく、簡略化・統合・削除の案を重視する。
- ドキュメントは日本語で書く。

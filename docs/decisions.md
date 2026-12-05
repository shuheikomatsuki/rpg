# 意思決定ログ

> 企画上の決定・方針変更・除外を時系列で記録する。
> 詳細な仕様は各ドキュメントに書き、ここには「何を・なぜ決めたか」と参照先のみを書く。
> 新しい決定は表の末尾に追記する。決定を覆した場合は、元の行を消さず、新しい行で変更を記録する。

## 記録

| # | 日付 | 区分 | 内容 | 理由 | 参照 |
|---|---|---|---|---|---|
| D-001 | 2026-12-05 | 方針変更 | モンスター収集・育成RPGから、人間が直接戦闘するパーティーRPGに変更 | 大量の魅力的なモンスター制作が個人開発のボトルネックになる。図鑑完成自体に魅力を感じなくなった | [overview.md](overview.md) |
| D-002 | 2026-12-05 | 除外 | モンスターの捕獲・収集を主軸にしない。図鑑完成を目標・主要なやり込みにしない | D-001に伴う | [gameplay/enemies.md](gameplay/enemies.md) / [endgame.md](endgame.md) |
| D-003 | 2026-12-05 | 除外 | モンスターの配合・繁殖・進化・飼育管理を基本的に採用しない | D-001に伴う | [gameplay/enemies.md](gameplay/enemies.md) |
| D-004 | 2026-12-05 | 確定 | 育成の中心を人間のレベル・職業・装備・技とする | D-001に伴う | [gameplay/equipment.md](gameplay/equipment.md) |
| D-005 | 2026-12-05 | 確定 | 開発リソースを探索・世界観・ストーリー・NPCの反応・自由行動に集中する | D-001に伴う | [overview.md](overview.md) |
| D-006 | 2026-12-05 | 確定 | 以前のモンスター育成RPGの構想を、新構想の確定仕様として復活させない。大会・競技施設の構造は「採用するか検討」の扱い | D-001に伴う | [story.md](story.md) |
| D-007 | 2026-12-05 | 確定 | ゴールは王道RPG、過程は自由度の高いサンドボックス。主軸は探索・冒険・育成・戦闘・ストーリー | 基本コンセプト | [overview.md](overview.md) |
| D-008 | 2026-12-05 | 確定 | 明確なクリア条件を設け、一人でもクリアできる。オンライン対戦の勝利はクリア条件にしない | 基本コンセプト | [story.md](story.md) / [online.md](online.md) |
| D-009 | 2026-12-05 | 確定 | 認知負荷の低さを最重視し、共通システムの組み合わせで自由度を実現する | 設計思想 | [design-principles.md](design-principles.md) |
| D-010 | 2026-12-05 | 確定 | 戦闘上の職業と日雇いバイトは別概念 | 概念の混同を避ける | [gameplay/classes.md](gameplay/classes.md) / [gameplay/part-time-work.md](gameplay/part-time-work.md) |
| D-011 | 2026-12-05 | 保留 | 犯罪を一切行わずにクリアできることを確定要件にしない（必須にするかも未決定） | ユーザー指示 | [gameplay/crime.md](gameplay/crime.md) |
| D-012 | 2026-12-05 | 除外 | 旧企画書の第19章は計画変更により削除。内容は引き継がない | ユーザー指示 | — |
| D-013 | 2026-12-05 | 確定 | 現時点は企画段階とし、実装・技術スタックは決定しない | フェーズ | [roadmap.md](roadmap.md) |

## 除外事項の所在

除外事項の詳細は各ドキュメントの「除外」セクションにある。

- モンスター収集・図鑑・配合など: [gameplay/enemies.md](gameplay/enemies.md)
- バイト用の専用スキル・ミニゲーム等: [gameplay/part-time-work.md](gameplay/part-time-work.md)
- 運転スキル・燃料・修理・改造等: [gameplay/transportation.md](gameplay/transportation.md)
- 疲労・空腹・眠気・睡眠強制: [gameplay/day-night.md](gameplay/day-night.md)
- 実ネットワークアクセス・ハッキングの複雑化等: [gameplay/underworld.md](gameplay/underworld.md)
- 複雑なスマホUI・多数の専用メニュー: [ui-ux.md](ui-ux.md)

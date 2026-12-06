# グラフィック・画風

> 関連: [asset-generation.md](asset-generation.md) / [gameplay/battle.md](gameplay/battle.md) / [gameplay/day-night.md](gameplay/day-night.md)

## 確定（方向性）

- 携帯ゲーム機時代（ポケモン ダイヤモンド・パール / ブラック・ホワイト、ドラクエ9）のようなグラフィックを目指す。
- フィールドはポケモン ダイヤモンド・パールのような雰囲気。
- 斜め見下ろし型のフィールド。
- ドット絵、またはドット絵に近い画風。
- デフォルメされた人間キャラクター。
- 立体感のある建物や自然環境。
- 現代的な要素（都市、道路、鉄道、空港など）と、ファンタジー的な要素（モンスター、遺跡）を描く。
- 建物内部にも入れる。
- 昼夜で景観が変化する（仕組みは [gameplay/day-night.md](gameplay/day-night.md)）。
- 戦闘はドラクエ型の正面視点とし、敵は静止画を動かす演出、味方は顔アイコンで表示する（詳細は [gameplay/battle.md](gameplay/battle.md)）。

## 有力候補

- 戦闘画面はフィールドとは別画面に遷移する方式（詳細は [gameplay/battle.md](gameplay/battle.md)）。

## 未決定事項

- 完全な2Dか、3D背景と2Dキャラクターを組み合わせる2.5Dか。
  - 2.5Dにする場合は、Blenderなどの3Dモデリングツールではなく、Three.jsなどでプログラム的に3D表現を作る。
  - ユーザーは、どちらかといえば2.5Dの方が好ましいと考えている（未確定）。
- 4方向移動か8方向移動か。
- 解像度、タイルサイズ、キャラクターのサイズや頭身。
- フィールド上に仲間を全員表示するか（[gameplay/party.md](gameplay/party.md) で扱う）。

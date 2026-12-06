import { readFileSync } from 'node:fs';
import { mapDesigns } from '../content/maps/index.ts';
import { encounters, enemies, police } from '../content/enemies.ts';
import { shops } from '../content/shops.ts';
import { items } from '../content/items.ts';
import { messages } from '../content/messages.ts';
import { members } from '../content/party.ts';
import { placeholderSamples } from '../content/textLimits.ts';
import { fillTemplate, placeholdersOf } from '../src/game/text/template.ts';
import { layoutText, textWidth } from '../src/game/text/layout.ts';
import { createWorld } from '../content/world.ts';
import { Game } from '../src/game/game.ts';
import { looks } from '../src/render/textures.ts';
import { prefabs } from '../content/prefabs.ts';
import { scenes } from '../content/scenes.ts';
import { newGameState } from '../content/start.ts';
import { generateMap } from '../src/game/map/generate.ts';
import { MapQuery } from '../src/game/map/query.ts';
import { parseSave } from '../src/game/save.ts';
import type { GameState } from '../src/game/state.ts';
import { dirs, dirStep, type Point } from '../src/game/types.ts';
import { pageIssues } from './text-issues.ts';

const errors: string[] = [];
const report = (message: string): void => {
  errors.push(message);
};
const fmt = (p: Point) => `(${p[0]},${p[1]})`;

const maps = new Map<string, MapQuery>();
for (const design of mapDesigns) {
  if (maps.has(design.id)) report(`マップ "${design.id}" が重複している`);
  try {
    maps.set(design.id, new MapQuery(generateMap(design, prefabs)));
  } catch (e) {
    report(e instanceof Error ? e.message : String(e));
  }
}

const entries = new Map<string, { at: Point; from: string }[]>();
const addEntry = (mapId: string, at: Point, from: string) => {
  const list = entries.get(mapId) ?? [];
  list.push({ at, from });
  entries.set(mapId, list);
};

const checkState = (label: string, state: GameState) => {
  try {
    parseSave(JSON.parse(JSON.stringify(state)));
  } catch (e) {
    report(`${label}: セーブ形式として読めない: ${e instanceof Error ? e.message : String(e)}`);
  }
  const map = maps.get(state.mapId);
  if (!map) {
    report(`${label}: マップ "${state.mapId}" が存在しない`);
    return;
  }
  const at: Point = [state.player.x, state.player.y];
  if (!map.isWalkable(at[0], at[1])) report(`${label}: 開始位置 ${fmt(at)} が歩けない場所にある（${state.mapId}）`);
  addEntry(state.mapId, at, label);
};

checkState('新しいゲーム', newGameState);
const sceneIds = new Set<string>();
for (const scene of scenes) {
  if (sceneIds.has(scene.id)) report(`場面 "${scene.id}" が重複している`);
  sceneIds.add(scene.id);
  checkState(`場面 "${scene.id}"`, scene.state);
  try {
    const game = new Game(createWorld(), scene.state);
    scene.setup?.(game);
  } catch (e) {
    report(`場面 "${scene.id}" の準備で失敗した: ${e instanceof Error ? e.message : String(e)}`);
  }
}

for (const map of maps.values()) {
  const id = map.map.id;
  for (const door of map.map.doors) {
    const label = `${id}: 出入口 "${door.id}" ${fmt(door.at)}`;
    const [dx, dy] = dirStep[door.approach];
    const approach: Point = [door.at[0] - dx, door.at[1] - dy];
    if (!map.isWalkable(approach[0], approach[1])) report(`${label} の手前 ${fmt(approach)} が歩けない場所にある`);
    const outward = !map.inBounds(door.at[0] + dx, door.at[1] + dy);
    if (map.isWalkable(door.at[0], door.at[1]) && !outward) report(`${label} が建物や壁ではなく、歩ける場所に置かれている（マップの端で外向きのものだけ許す）`);
    const target = maps.get(door.target.map);
    if (!target) {
      report(`${label} の行き先のマップ "${door.target.map}" が存在しない`);
      continue;
    }
    if (!target.isWalkable(door.target.at[0], door.target.at[1])) report(`${label} の行き先 ${door.target.map} ${fmt(door.target.at)} が歩けない場所にある`);
    addEntry(door.target.map, door.target.at, label);
  }
}

for (const map of maps.values()) {
  const id = map.map.id;
  for (const entry of entries.get(id) ?? []) {
    const reach = map.reachableFrom(entry.at);
    for (const door of map.map.doors) {
      const [dx, dy] = dirStep[door.approach];
      const approach: Point = [door.at[0] - dx, door.at[1] - dy];
      if (!map.inBounds(approach[0], approach[1]) || !map.isWalkable(approach[0], approach[1])) continue;
      if (!reach[map.index(approach[0], approach[1])]) report(`${id}: ${entry.from} の位置 ${fmt(entry.at)} から、出入口 "${door.id}" ${fmt(door.at)} に歩いて到達できない`);
    }
  }
}

for (const map of maps.values()) {
  for (const sign of map.map.signs) {
    const label = `${map.map.id}: 看板 ${fmt(sign.at)}`;
    if (!messages[sign.message]) report(`${label} の文章 "${sign.message}" が存在しない`);
    const readable = dirs.some((d) => {
      const [dx, dy] = dirStep[d];
      return map.isWalkable(sign.at[0] - dx, sign.at[1] - dy);
    });
    if (!readable) report(`${label} の上下左右がすべて歩けず、読めない`);
  }
  for (const npc of map.map.npcs) {
    const label = `${map.map.id}: 人 "${npc.id}" ${fmt(npc.at)}`;
    if (!messages[npc.talk]) report(`${label} の会話 "${npc.talk}" が存在しない`);
    if (!looks[npc.look]) report(`${label} の見た目 "${npc.look}" が存在しない。存在する見た目: ${Object.keys(looks).join(', ')}`);
    const reachable = dirs.some((d) => {
      const [dx, dy] = dirStep[d];
      return map.isWalkable(npc.at[0] - dx, npc.at[1] - dy);
    });
    if (!reachable) report(`${label} の上下左右がすべて歩けず、話しかけられない`);
  }
}

const glyphs: unknown = JSON.parse(readFileSync('assets/fonts/glyphs.json', 'utf8'));
const glyphChars = new Set(typeof glyphs === 'object' && glyphs !== null && 'chars' in glyphs && typeof glyphs.chars === 'string' ? glyphs.chars : '');
if (glyphChars.size === 0) report('文字の画像（assets/fonts/glyphs.json）が読めない（pnpm fonts:build で作り直す）');

let pageCount = 0;
for (const [id, pages] of Object.entries(messages)) {
  if (pages.length === 0) report(`文章 "${id}" にページがない`);
  pages.forEach((page, i) => {
    pageCount++;
    const missing = [...new Set(page)].filter((c) => c !== '\n' && !glyphChars.has(c));
    if (missing.length > 0) report(`文章 "${id}" ${i + 1}ページ目: 文字「${missing.join('')}」の画像がない（別の文字に変える。フォントにある文字なら pnpm fonts:build で作り直す）`);
    const unknown = placeholdersOf(page).filter((p) => placeholderSamples[p] === undefined);
    if (unknown.length > 0) report(`文章 "${id}" ${i + 1}ページ目: 差し込み {${unknown.join('}, {')}} の最長の例が content/textLimits.ts にない`);
    for (const issue of pageIssues(fillTemplate(page, placeholderSamples))) report(`文章 "${id}" ${i + 1}ページ目: ${issue}（言い回しを変えるか、改行やページの区切りを入れて直す）`);
  });
  if (id.startsWith('battle.log.') && (pages.length !== 1 || layoutText(fillTemplate(pages[0] ?? '', placeholderSamples)).length !== 1)) {
    report(`文章 "${id}": 戦闘の記録は3行ずつまとめて表示するので、最も長い差し込みでも1ページ1行に収める`);
  }
}

const fitsSample = (label: string, value: string, sampleKey: string) => {
  const sample = placeholderSamples[sampleKey] ?? '';
  if (textWidth(value) > textWidth(sample)) report(`${label}「${value}」が、文章の検査で想定している最長の長さ（「${sample}」）より長い`);
};
for (const [id, item] of Object.entries(items)) fitsSample(`道具 "${id}" の名前`, item.name, 'item');
for (const [id, m] of Object.entries(members)) {
  fitsSample(`仲間 "${id}" の名前`, m.name, 'name');
  if (!looks[m.look]) report(`仲間 "${id}" の見た目 "${m.look}" が存在しない`);
  m.levels.forEach((row, i) => {
    const prev = m.levels[i - 1];
    if (prev && row.exp <= prev.exp) report(`仲間 "${id}" のレベル${i + 1}の必要経験値が、前のレベル以下`);
  });
}
for (const [id, e] of Object.entries(enemies)) {
  fitsSample(`敵 "${id}" の名前（同じ敵が複数いるときの「Ａ」を含む）`, `${e.name}Ａ`, 'enemy');
  if (!/^#[0-9a-f]{6}$/i.test(e.color)) report(`敵 "${id}" の色 "${e.color}" が #rrggbb の形でない`);
}
for (const [id, table] of Object.entries(encounters)) {
  for (const [time, rows] of Object.entries(table)) {
    if (rows.length === 0) report(`出現表 "${id}" の ${time} が空`);
    for (const entry of rows) {
      if (entry.weight <= 0) report(`出現表 "${id}" の ${time}: 出やすさが0以下`);
      if (entry.enemies.length === 0) report(`出現表 "${id}" の ${time}: 敵の組み合わせが空`);
      for (const e of entry.enemies) if (!enemies[e]) report(`出現表 "${id}" の ${time}: 敵 "${e}" が存在しない`);
    }
  }
}
police.forEach((group, i) => {
  if (group.length === 0) report(`警察の編成 ★${i + 1} が空`);
  for (const e of group) if (!enemies[e]) report(`警察の編成 ★${i + 1}: 敵 "${e}" が存在しない`);
});
for (const [id, shop] of Object.entries(shops)) {
  if (shop.items.length === 0) report(`店 "${id}" の品物が空`);
  for (const item of shop.items) if (!items[item]) report(`店 "${id}": 道具 "${item}" が存在しない`);
}
for (const map of maps.values()) {
  for (const npc of map.map.npcs) if (npc.shop !== undefined && !shops[npc.shop]) report(`${map.map.id}: 人 "${npc.id}" の店 "${npc.shop}" が存在しない`);
}
for (const design of mapDesigns) {
  if (design.encounters && !encounters[design.encounters.table]) report(`${design.id}: 出現表 "${design.encounters.table}" が存在しない`);
}
const checkItems = (label: string, state: GameState) => {
  for (const id of [...Object.keys(state.items), ...Object.keys(state.stolen)]) if (!items[id]) report(`${label}: 道具 "${id}" が存在しない`);
  for (const m of state.party) if (!members[m.id]) report(`${label}: 仲間 "${m.id}" が存在しない`);
};
checkItems('新しいゲーム', newGameState);
for (const scene of scenes) checkItems(`場面 "${scene.id}"`, scene.state);

const visited = new Set<string>([newGameState.mapId]);
const queue = [newGameState.mapId];
while (queue.length > 0) {
  const id = queue.shift();
  const map = id === undefined ? undefined : maps.get(id);
  if (!map) continue;
  for (const door of map.map.doors) {
    if (visited.has(door.target.map) || !maps.has(door.target.map)) continue;
    visited.add(door.target.map);
    queue.push(door.target.map);
  }
}
for (const id of maps.keys()) {
  if (!visited.has(id)) report(`マップ "${id}" に、新しいゲームの開始地点から出入口をたどって到達できない`);
}

if (errors.length > 0) {
  console.error(`データ検査: ${errors.length} 件の問題`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}
console.log(`データ検査: 問題なし（マップ ${maps.size}、出入口 ${[...maps.values()].reduce((n, m) => n + m.map.doors.length, 0)}、場面 ${scenes.length}、文章 ${pageCount}ページ）`);

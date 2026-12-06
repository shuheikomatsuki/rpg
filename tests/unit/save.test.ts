import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseSave } from '../../src/game/save.ts';
import { saveVersion } from '../../src/game/state.ts';

const fixture = (name: string): unknown => JSON.parse(readFileSync(`tests/fixtures/saves/${name}`, 'utf8'));

test('版1のセーブデータを、現在の版に変換して読み込める（docs/save.md: 古いバージョンのサンプルを残して確認する）', () => {
  const state = parseSave(fixture('v1.json'));
  assert.equal(state.version, saveVersion);
  assert.equal(state.mapId, 'shop-inside');
  assert.deepEqual(state.player, { x: 6, y: 6, facing: 'up' });
  assert.equal(state.minutes, 1260);
  assert.equal(state.day, 3);
  assert.equal(state.money, 120);
  assert.deepEqual(state.flags, ['met-elder']);
  assert.equal(state.party.length, 1);
  assert.deepEqual(state.items, {});
});

test('版2のセーブデータを、現在の版に変換して読み込める', () => {
  const state = parseSave(fixture('v2.json'));
  assert.equal(state.version, saveVersion);
  assert.deepEqual(state.player, { x: 20, y: 9, facing: 'left' });
  assert.deepEqual(state.party, [{ id: 'hero', level: 3, exp: 60, hpLost: 5, mpUsed: 2 }]);
  assert.deepEqual(state.items, { herb: 1, bread: 3 });
  assert.deepEqual(state.stolen, {});
});

test('未対応の版のセーブデータは読み込まない', () => {
  assert.throws(() => parseSave({ version: 999 }), /未対応のセーブの版/);
});

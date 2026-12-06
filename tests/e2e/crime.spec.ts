import { expect, test } from '@playwright/test';
import { advance, openScene, press, state, walk } from './helpers.ts';

async function choose(page: Parameters<typeof state>[0], label: string) {
  let s = await state(page);
  const index = s.choice?.options.findIndex((o) => o.label === label) ?? -1;
  expect(index).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < index; i++) s = await press(page, 'down');
  return press(page, 'confirm');
}

test('店の人に話しかけると、買う・万引きする（赤）・やめるが出て、買うとお金が減り道具が増える', async ({ page }) => {
  await openScene(page, 'shop-counter');
  const s = await state(page);
  expect(s.choice?.options).toEqual([
    { label: '買う', crime: false, witnessed: false },
    { label: '万引きする', crime: true, witnessed: false },
    { label: 'やめる', crime: false, witnessed: false },
  ]);
  await choose(page, '買う');
  const bought = await choose(page, 'やくそう　8');
  expect(bought.money).toBe(492);
  expect(bought.items['herb']).toBe(3);
  expect(bought.stolen).toEqual({});
});

test('万引きを続けると見つかって通報され、★1になり、セーブできなくなる', async ({ page }) => {
  await openScene(page, 'shop-counter');
  let s = await state(page);
  let stolen = 0;
  for (let i = 0; i < 20 && s.wanted === 0; i++) {
    if (!s.choice) {
      s = await advance(page, (x) => x.message === null && x.choice === null);
      s = await press(page, 'confirm');
      s = await advance(page, (x) => x.choice !== null);
    }
    s = await choose(page, '万引きする');
    s = await advance(page, (x) => x.message !== null);
    if (s.wanted === 0) stolen++;
  }
  expect(s.wanted).toBe(1);
  expect(s.canSave).toBe(false);
  expect(Object.values(s.stolen).reduce((a, b) => a + b, 0)).toBe(stolen);
});

test('追われているときに建物に入ると、警戒が下がって警察をまける', async ({ page }) => {
  await openScene(page, 'town-wanted');
  const chased = await state(page);
  expect(chased.wanted).toBe(1);
  expect(chased.symbols.filter((s) => s.kind === 'police').length).toBe(2);
  await walk(page, 'up', 1);
  const inside = await walk(page, 'up', 1);
  expect(inside.mapId).toBe('shop-inside');
  expect(inside.wanted).toBe(0);
  expect(inside.message?.lines).toEqual(['警察をまいたようだ。']);
  expect(inside.canSave).toBe(true);
});

test('警官に見られながら建物に入ると、警戒は下がらず、警官が中まで追ってくる', async ({ page }) => {
  await openScene(page, 'town-wanted-seen');
  await walk(page, 'up', 1);
  const inside = await walk(page, 'up', 1);
  expect(inside.mapId).toBe('shop-inside');
  expect(inside.wanted).toBe(1);
  expect(inside.message?.lines).toEqual(['警官に見られていた！', '追ってくる！']);
  expect(inside.canSave).toBe(false);
  const police = inside.symbols.filter((s) => s.kind === 'police');
  expect(police.length).toBe(2);
  for (const p of police) expect(Math.abs(p.x - inside.player.x) + Math.abs(p.y - inside.player.y)).toBeLessThanOrEqual(3);
  const caught = await advance(page, (x) => x.battle !== null);
  expect(caught.mapId).toBe('shop-inside');
  expect(caught.battle?.groups).toEqual([{ name: '警官', count: 1 }, { name: '警察犬', count: 1 }]);
});

test('警察との戦闘でこうさんすると逮捕され、罰金と没収のあと翌朝に町で再開する', async ({ page }) => {
  await openScene(page, 'battle-police');
  const before = await state(page);
  expect(before.choice?.options.map((o) => o.label)).toEqual(['たたかう', 'ぼうぎょ', 'どうぐ', 'にげる', 'こうさん']);
  await choose(page, 'こうさん');
  const after = await advance(page, (s) => s.battle === null && s.message === null);
  expect(after.mapId).toBe('test-town');
  expect(after.player).toEqual({ x: 14, y: 12, facing: 'down' });
  expect(after.day).toBe(before.day + 1);
  expect(after.clock).toBe('07:00');
  expect(after.money).toBe(before.money - 100);
  expect(after.wanted).toBe(0);
  expect(after.party[0]?.hpLost).toBe(0);
});

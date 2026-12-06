import type { GameState, Member, Position } from './state.ts';
import { saveVersion } from './state.ts';
import { dirs, type Dir } from './types.ts';

export class SaveFormatError extends Error {}

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(obj: Json, key: string): number {
  const v = obj[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new SaveFormatError(`${key} が数値ではない`);
  return v;
}

function str(obj: Json, key: string): string {
  const v = obj[key];
  if (typeof v !== 'string') throw new SaveFormatError(`${key} が文字列ではない`);
  return v;
}

function rec(obj: Json, key: string): Json {
  const v = obj[key];
  if (!isRecord(v)) throw new SaveFormatError(`${key} がない`);
  return v;
}

function dir(obj: Json, key: string): Dir {
  const v = obj[key];
  if (typeof v !== 'string' || !(dirs as readonly string[]).includes(v)) throw new SaveFormatError(`${key} が向きではない`);
  return dirs.find((d) => d === v) ?? 'down';
}

const migrations: Readonly<Record<number, (data: Json) => Json>> = {
  1: (data) => {
    const player = rec(data, 'player');
    return {
      ...data,
      version: 2,
      party: [{ id: 'hero', level: 1, exp: 0, hpLost: 0, mpUsed: 0 }],
      items: {},
      respawn: { mapId: str(data, 'mapId'), x: num(player, 'x'), y: num(player, 'y'), facing: dir(player, 'facing') },
    };
  },
  2: (data) => ({ ...data, version: 3, stolen: {} }),
};

function migrate(data: Json): Json {
  let current = data;
  for (;;) {
    const version = num(current, 'version');
    if (version === saveVersion) return current;
    const step = migrations[version];
    if (!step) throw new SaveFormatError(`未対応のセーブの版: ${version}`);
    current = step(current);
  }
}

function member(value: unknown): Member {
  if (!isRecord(value)) throw new SaveFormatError('party の要素が不正');
  return { id: str(value, 'id'), level: num(value, 'level'), exp: num(value, 'exp'), hpLost: num(value, 'hpLost'), mpUsed: num(value, 'mpUsed') };
}

function position(value: Json): Position {
  return { mapId: str(value, 'mapId'), x: num(value, 'x'), y: num(value, 'y'), facing: dir(value, 'facing') };
}

export function parseSave(raw: unknown): GameState {
  if (!isRecord(raw)) throw new SaveFormatError('セーブデータがオブジェクトではない');
  const data = migrate(raw);
  const player = rec(data, 'player');
  const flags = data['flags'];
  if (!Array.isArray(flags) || !flags.every((f): f is string => typeof f === 'string')) throw new SaveFormatError('flags が文字列の配列ではない');
  const party = data['party'];
  if (!Array.isArray(party) || party.length === 0) throw new SaveFormatError('party が空');
  const counts = (key: string): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const [id, n] of Object.entries(rec(data, key))) {
      if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) throw new SaveFormatError(`${key}.${id} が個数ではない`);
      out[id] = n;
    }
    return out;
  };
  return {
    version: saveVersion,
    mapId: str(data, 'mapId'),
    player: { x: num(player, 'x'), y: num(player, 'y'), facing: dir(player, 'facing') },
    minutes: num(data, 'minutes'),
    day: num(data, 'day'),
    money: num(data, 'money'),
    flags,
    seed: num(data, 'seed'),
    party: party.map(member),
    items: counts('items'),
    respawn: position(rec(data, 'respawn')),
    stolen: counts('stolen'),
  };
}

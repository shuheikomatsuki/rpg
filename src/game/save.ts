import { dirs, type Dir } from './types.ts';
import type { GameState } from './state.ts';

export class SaveFormatError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function num(obj: Record<string, unknown>, key: string): number {
  const v = obj[key];
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new SaveFormatError(`${key} が数値ではない`);
  return v;
}

function str(obj: Record<string, unknown>, key: string): string {
  const v = obj[key];
  if (typeof v !== 'string') throw new SaveFormatError(`${key} が文字列ではない`);
  return v;
}

function isDir(value: unknown): value is Dir {
  return typeof value === 'string' && (dirs as readonly string[]).includes(value);
}

export function parseSave(data: unknown): GameState {
  if (!isRecord(data)) throw new SaveFormatError('セーブデータがオブジェクトではない');
  const version = num(data, 'version');
  if (version !== 1) throw new SaveFormatError(`未対応のセーブの版: ${version}`);
  const player = data['player'];
  if (!isRecord(player)) throw new SaveFormatError('player がない');
  const facing = player['facing'];
  if (!isDir(facing)) throw new SaveFormatError('player.facing が不正');
  const flags = data['flags'];
  if (!Array.isArray(flags) || !flags.every((f): f is string => typeof f === 'string')) throw new SaveFormatError('flags が文字列の配列ではない');
  return {
    version: 1,
    mapId: str(data, 'mapId'),
    player: { x: num(player, 'x'), y: num(player, 'y'), facing },
    minutes: num(data, 'minutes'),
    day: num(data, 'day'),
    money: num(data, 'money'),
    flags,
    seed: num(data, 'seed'),
  };
}

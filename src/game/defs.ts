export interface ItemDef {
  readonly name: string;
  readonly price: number;
  readonly heal?: number;
}

export interface Stats {
  readonly hp: number;
  readonly mp: number;
  readonly atk: number;
  readonly def: number;
  readonly agi: number;
}

export interface MemberDef {
  readonly name: string;
  readonly look: string;
  readonly levels: readonly (Stats & { readonly exp: number })[];
}

export function statsAt(def: MemberDef, level: number): Stats & { readonly exp: number } {
  const row = def.levels[Math.min(def.levels.length, Math.max(1, level)) - 1];
  if (!row) throw new Error(`${def.name} の能力値の表が空`);
  return row;
}

export type SymbolKind = 'beast' | 'humanoid' | 'machine';

export interface EnemyDef {
  readonly name: string;
  readonly look: SymbolKind;
  readonly color: string;
  readonly level: number;
  readonly hp: number;
  readonly atk: number;
  readonly def: number;
  readonly agi: number;
  readonly exp: number;
  readonly money: number;
}

export interface EncounterEntry {
  readonly symbol: SymbolKind;
  readonly enemies: readonly string[];
  readonly weight: number;
}

export interface EncounterTable {
  readonly day: readonly EncounterEntry[];
  readonly night: readonly EncounterEntry[];
}

export function levelForExp(def: MemberDef, exp: number): number {
  let level = 1;
  while (level < def.levels.length && exp >= (def.levels[level]?.exp ?? Number.POSITIVE_INFINITY)) level++;
  return level;
}

export interface ShopDef {
  readonly items: readonly string[];
}

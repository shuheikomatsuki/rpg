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

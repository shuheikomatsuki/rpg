import type { Dir, Point } from '../types.ts';

export type Terrain = 'grass' | 'flower' | 'road' | 'water' | 'floor' | 'wall';
export type PropKind = 'tree' | 'lamp' | 'sign';
export type WallMaterial = 'plaster' | 'brick';
export type RoofColor = 'red' | 'blue' | 'green';

export interface DoorTarget {
  readonly map: string;
  readonly at: Point;
  readonly facing: Dir;
}

export interface Door {
  readonly id: string;
  readonly at: Point;
  readonly approach: Dir;
  readonly target: DoorTarget;
}

export interface Building {
  readonly id: string;
  readonly at: Point;
  readonly size: Point;
  readonly stories: number;
  readonly wall: WallMaterial;
  readonly roof: RoofColor;
  readonly doorX: number;
}

export interface Prop {
  readonly kind: PropKind;
  readonly at: Point;
}

export interface Sign {
  readonly at: Point;
  readonly message: string;
}

export interface Npc {
  readonly id: string;
  readonly at: Point;
  readonly facing: Dir;
  readonly look: string;
  readonly talk: string;
  readonly shop?: string;
}

export interface Encounters {
  readonly table: string;
  readonly max: number;
}

export interface GameMap {
  readonly id: string;
  readonly kind: 'outdoor' | 'indoor';
  readonly width: number;
  readonly height: number;
  readonly terrain: readonly Terrain[];
  readonly props: readonly Prop[];
  readonly buildings: readonly Building[];
  readonly doors: readonly Door[];
  readonly signs: readonly Sign[];
  readonly npcs: readonly Npc[];
  readonly encounters: Encounters | null;
}

import type { Dir, Point } from '../types.ts';
import type { DoorTarget, Encounters, PropKind, RoofColor, Terrain, WallMaterial } from './types.ts';

export interface Area {
  readonly at: Point;
  readonly size: Point;
}

export interface BuildingPrefab {
  readonly size: Point;
  readonly stories: number;
  readonly wall: WallMaterial;
  readonly roof: RoofColor;
  readonly doorOffset: number;
}

export type DesignOp =
  | { readonly op: 'fill'; readonly terrain: Terrain; readonly area: Area }
  | { readonly op: 'road'; readonly from: Point; readonly to: Point; readonly width: number }
  | { readonly op: 'border'; readonly prop: PropKind; readonly gaps?: readonly Point[] }
  | { readonly op: 'walls' }
  | { readonly op: 'building'; readonly id: string; readonly prefab: string; readonly at: Point; readonly roof?: RoofColor; readonly door: DoorTarget }
  | { readonly op: 'props'; readonly kind: PropKind; readonly at: readonly Point[] }
  | { readonly op: 'sign'; readonly at: Point; readonly message: string }
  | { readonly op: 'npc'; readonly id: string; readonly at: Point; readonly facing: Dir; readonly look: string; readonly talk: string; readonly shop?: string }
  | { readonly op: 'scatter'; readonly kind: PropKind | 'flower'; readonly area: Area; readonly density: number; readonly seed: number }
  | { readonly op: 'exit'; readonly id: string; readonly at: Point; readonly approach: Dir; readonly target: DoorTarget };

export interface MapDesign {
  readonly id: string;
  readonly kind: 'outdoor' | 'indoor';
  readonly size: Point;
  readonly base: Terrain;
  readonly encounters?: Encounters;
  readonly ops: readonly DesignOp[];
}

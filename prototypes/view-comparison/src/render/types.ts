import type * as THREE from 'three';
import type { Player } from '../game/player';

export interface ViewRenderer {
  readonly label: string;
  update(player: Player, night: number): void;
  draw(renderer: THREE.WebGLRenderer): void;
}

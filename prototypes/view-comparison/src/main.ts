import * as THREE from 'three';
import mapData from './game/testMap.json';
import { GridMap, type MapData } from './game/map';
import { Player, type Dir } from './game/player';
import { createTextures } from './render/textures';
import { FlatRenderer } from './render/flatRenderer';
import { DepthRenderer } from './render/depthRenderer';
import type { ViewRenderer } from './render/types';

const map = new GridMap(mapData as MapData);
const player = new Player(map.start.x, map.start.y);
const tex = createTextures();
const views: ViewRenderer[] = [new FlatRenderer(map, tex), new DepthRenderer(map, tex)];

const params = new URLSearchParams(location.search);
let viewIndex = params.get('view') === '25d' ? 1 : 0;
let nightTarget = params.get('night') === '1' ? 1 : 0;
let night = nightTarget;

const renderer = new THREE.WebGLRenderer({ antialias: false });
renderer.setPixelRatio(1);
renderer.setSize(320, 240, false);
document.getElementById('app')!.appendChild(renderer.domElement);
const hud = document.getElementById('hud')!;

const keyDirs: Record<string, Dir> = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};
const held: Dir[] = [];
addEventListener('keydown', (e) => {
  const d = keyDirs[e.code];
  if (d) {
    e.preventDefault();
    if (!held.includes(d)) held.push(d);
    return;
  }
  if (e.code === 'KeyV') viewIndex = (viewIndex + 1) % views.length;
  if (e.code === 'KeyN') nightTarget = nightTarget ? 0 : 1;
});
addEventListener('keyup', (e) => {
  const d = keyDirs[e.code];
  if (d) held.splice(held.indexOf(d), 1);
});
addEventListener('blur', () => { held.length = 0; });

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  player.update(dt, held.length ? held[held.length - 1] : null, map);
  night += Math.sign(nightTarget - night) * Math.min(Math.abs(nightTarget - night), dt * 1.5);
  const view = views[viewIndex];
  view.update(player, night);
  view.draw(renderer);
  hud.textContent = `表示: ${view.label} / ${nightTarget ? '夜' : '昼'}　矢印・WASD: 移動　V: 2D/2.5D切替　N: 昼夜切替`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

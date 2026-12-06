import * as THREE from 'three';
import type { MapQuery } from '../game/map/query.ts';
import type { Building } from '../game/map/types.ts';
import { characterTexture, context2d, pixelTexture, type Textures } from './textures.ts';

const storyHeight = 1.1;
const roofRise = 0.9;
const overhang = 0.15;
const tile = 16;
const indoorWallHeight = 1.2;
const indoorLowWall = 0.25;

function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, positions: readonly THREE.Vector3[], rotateX = 0): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, positions.length));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rotateX, 0, 0));
  const s = new THREE.Vector3(1, 1, 1);
  positions.forEach((p, i) => mesh.setMatrixAt(i, m.compose(p, q, s)));
  mesh.count = positions.length;
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}

export class MapScene {
  readonly scene = new THREE.Scene();
  readonly indoor: boolean;
  readonly glowMaterials: THREE.MeshBasicMaterial[] = [];
  readonly lampHead: THREE.MeshBasicMaterial;
  readonly player: THREE.Sprite;
  readonly npcs = new Map<string, THREE.Sprite>();
  readonly symbols = new Map<number, THREE.Sprite>();

  constructor(query: MapQuery, tex: Textures) {
    const map = query.map;
    this.indoor = map.kind === 'indoor';
    this.scene.add(this.buildGround(query, tex));
    this.lampHead = new THREE.MeshBasicMaterial({ color: '#3a3a42' });
    this.buildProps(query, tex);
    for (const b of map.buildings) this.buildBuilding(b, tex);
    if (this.indoor) this.buildIndoorWalls(query, tex);
    this.player = new THREE.Sprite(new THREE.SpriteMaterial({ map: characterTexture(tex, 'hero', 'down', 0) }));
    this.player.center.set(0.5, 0);
    this.scene.add(this.player);
    for (const npc of map.npcs) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: characterTexture(tex, npc.look, npc.facing, 0) }));
      sprite.center.set(0.5, 0);
      sprite.position.set(npc.at[0] + 0.5, 0, npc.at[1] + 0.5);
      this.npcs.set(npc.id, sprite);
      this.scene.add(sprite);
    }
  }

  private glowMaterial(color: string): THREE.MeshBasicMaterial {
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    this.glowMaterials.push(m);
    return m;
  }

  private buildGround(query: MapQuery, tex: Textures): THREE.Mesh {
    const map = query.map;
    const canvas = document.createElement('canvas');
    canvas.width = map.width * tile;
    canvas.height = map.height * tile;
    const ctx = context2d(canvas);
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const t = query.terrainAt(x, y) ?? 'grass';
        ctx.drawImage(tex.tiles[t === 'wall' ? 'floor' : t], x * tile, y * tile);
      }
    }
    const texture = pixelTexture(canvas);
    const geometry = new THREE.PlaneGeometry(map.width, map.height);
    geometry.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: texture }));
    mesh.position.set(map.width / 2, 0, map.height / 2);
    return mesh;
  }

  private buildProps(query: MapQuery, tex: Textures): void {
    const trees = query.map.props.filter((p) => p.kind === 'tree').map((p) => p.at);
    const lamps = query.map.props.filter((p) => p.kind === 'lamp').map((p) => p.at);
    const signs = query.map.props.filter((p) => p.kind === 'sign').map((p) => p.at);
    if (trees.length > 0) {
      const leaf = new THREE.MeshLambertMaterial({ color: '#2f8a36', flatShading: true });
      const at = (h: number) => trees.map(([x, y]) => new THREE.Vector3(x + 0.5, h, y + 0.5));
      this.scene.add(
        instanced(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 6), new THREE.MeshLambertMaterial({ color: '#7a4a28' }), at(0.25)),
        instanced(new THREE.ConeGeometry(0.5, 0.8, 7), leaf, at(0.75)),
        instanced(new THREE.ConeGeometry(0.38, 0.7, 7), leaf, at(1.15)),
      );
    }
    if (signs.length > 0) {
      const at = (h: number) => signs.map(([x, y]) => new THREE.Vector3(x + 0.5, h, y + 0.5));
      this.scene.add(
        instanced(new THREE.BoxGeometry(0.1, 0.5, 0.1), new THREE.MeshLambertMaterial({ color: '#6b4524' }), at(0.25)),
        instanced(new THREE.BoxGeometry(0.7, 0.4, 0.08), new THREE.MeshLambertMaterial({ color: '#b98a52' }), at(0.6)),
      );
    }
    if (lamps.length > 0) {
      const at = (h: number) => lamps.map(([x, y]) => new THREE.Vector3(x + 0.5, h, y + 0.5));
      const glow = this.glowMaterial('#ffffff');
      glow.map = tex.glow;
      const pool = this.glowMaterial('#ffcf80');
      pool.map = tex.glow;
      this.scene.add(
        instanced(new THREE.BoxGeometry(0.08, 1.3, 0.08), new THREE.MeshLambertMaterial({ color: '#45454f' }), at(0.65)),
        instanced(new THREE.BoxGeometry(0.28, 0.18, 0.28), this.lampHead, at(1.35)),
        instanced(new THREE.PlaneGeometry(1.6, 1.6), glow, lamps.map(([x, y]) => new THREE.Vector3(x + 0.5, 1.35, y + 0.65))),
        instanced(new THREE.PlaneGeometry(4.5, 4.5), pool, at(0.02), -Math.PI / 2),
      );
    }
  }

  private buildBuilding(b: Building, tex: Textures): void {
    const [bx, by] = b.at;
    const [bw, bh] = b.size;
    const height = b.stories * storyHeight;
    const front = new THREE.MeshLambertMaterial({ map: pixelTexture(tex.wall[b.wall], [bw, b.stories]) });
    const side = new THREE.MeshLambertMaterial({ map: pixelTexture(tex.wallPlain[b.wall], [bh, b.stories]) });
    const top = new THREE.MeshLambertMaterial({ color: '#6a5a4a' });
    const box = new THREE.Mesh(new THREE.BoxGeometry(bw, height, bh), [side, side, top, top, front, front]);
    const cx = bx + bw / 2;
    const cz = by + bh / 2;
    box.position.set(cx, height / 2, cz);
    this.scene.add(box);

    const half = bh / 2 + overhang;
    const slopeLen = Math.hypot(half, roofRise);
    const angle = Math.atan2(roofRise, half);
    const roofMat = new THREE.MeshLambertMaterial({ map: pixelTexture(tex.roof[b.roof], [bw + overhang * 2, Math.ceil(slopeLen)]) });
    for (const dir of [1, -1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(bw + overhang * 2, 0.06, slopeLen), roofMat);
      slope.position.set(cx, height + roofRise / 2, cz + (dir * half) / 2);
      slope.rotation.x = dir * angle;
      this.scene.add(slope);
    }
    const gable = new THREE.Shape();
    gable.moveTo(-bh / 2, 0);
    gable.lineTo(bh / 2, 0);
    gable.lineTo(0, (roofRise * (bh / 2)) / half);
    gable.closePath();
    const gableGeo = new THREE.ShapeGeometry(gable);
    gableGeo.rotateY(Math.PI / 2);
    const gableMat = new THREE.MeshLambertMaterial({ color: b.wall === 'plaster' ? '#e0d2b4' : '#9a5236', side: THREE.DoubleSide });
    for (const end of [bx, bx + bw]) {
      const g = new THREE.Mesh(gableGeo, gableMat);
      g.position.set(end, height, cz);
      this.scene.add(g);
    }

    const door = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: tex.door[b.wall] }));
    door.position.set(b.doorX + 0.5, 0.5, by + bh + 0.01);
    this.scene.add(door);

    const windows: THREE.Vector3[] = [];
    for (let s = 0; s < b.stories; s++) {
      for (let x = bx; x < bx + bw; x++) {
        if (s === 0 && x === b.doorX) continue;
        windows.push(new THREE.Vector3(x + 0.5, s * storyHeight + 0.6, by + bh + 0.15));
      }
    }
    const windowGlow = this.glowMaterial('#ffc870');
    windowGlow.map = tex.glow;
    this.scene.add(instanced(new THREE.PlaneGeometry(1.1, 1.1), windowGlow, windows));
  }

  private buildIndoorWalls(query: MapQuery, tex: Textures): void {
    const map = query.map;
    const tall: THREE.Vector3[] = [];
    const low: THREE.Vector3[] = [];
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (query.terrainAt(x, y) !== 'wall' || query.doorAt(x, y)) continue;
        if (y === map.height - 1) low.push(new THREE.Vector3(x + 0.5, indoorLowWall / 2, y + 0.5));
        else tall.push(new THREE.Vector3(x + 0.5, indoorWallHeight / 2, y + 0.5));
      }
    }
    const material = new THREE.MeshLambertMaterial({ map: tex.innerWall });
    this.scene.add(
      instanced(new THREE.BoxGeometry(1, indoorWallHeight, 1), material, tall),
      instanced(new THREE.BoxGeometry(1, indoorLowWall, 1), new THREE.MeshLambertMaterial({ color: '#7a5a3a' }), low),
    );
    const mats = map.doors.map((d) => new THREE.Vector3(d.at[0] + 0.5, 0.01, d.at[1] + 0.5));
    this.scene.add(instanced(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshLambertMaterial({ color: '#8c2f2f' }), mats, -Math.PI / 2));
  }
}

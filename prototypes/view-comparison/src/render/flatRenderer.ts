import * as THREE from 'three';
import type { GridMap, TileKind } from '../game/map';
import type { Player } from '../game/player';
import type { Textures } from './textures';
import type { ViewRenderer } from './types';

const viewW = 20;
const viewH = 15;

export class FlatRenderer implements ViewRenderer {
  readonly label = '2D';
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-viewW / 2, viewW / 2, viewH / 2, -viewH / 2, 0.1, 100);
  private readonly playerMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly overlay: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly glows: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];

  constructor(map: GridMap, private readonly tex: Textures) {
    this.scene.background = new THREE.Color('#000000');
    const plane = new THREE.PlaneGeometry(1, 1);
    const mat = new Map<THREE.Texture, THREE.MeshBasicMaterial>();
    const material = (t: THREE.Texture, transparent = false) => {
      let m = mat.get(t);
      if (!m) {
        m = new THREE.MeshBasicMaterial({ map: t, transparent });
        mat.set(t, m);
      }
      return m;
    };
    const place = (t: THREE.Texture, x: number, y: number, z: number, transparent = false) => {
      const mesh = new THREE.Mesh(plane, material(t, transparent));
      mesh.position.set(x + 0.5, -(y + 0.5), z);
      this.scene.add(mesh);
    };
    const ground: Record<TileKind, THREE.Texture> = {
      grass: tex.grass,
      flower: tex.flower,
      road: tex.road,
      water: tex.water,
      tree: tex.grass,
      lamp: tex.grass,
    };
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const kind = map.tileAt(x, y);
        place(ground[kind], x, y, 0);
        if (kind === 'tree') place(tex.tree2d, x, y, 0.1, true);
        if (kind === 'lamp') place(tex.lamp2d, x, y, 0.1, true);
      }
    }
    for (const b of map.buildings) {
      for (let y = b.y; y < b.y + b.h; y++) {
        for (let x = b.x; x < b.x + b.w; x++) {
          const front = y === b.y + b.h - 1;
          const upperFront = b.stories > 1 && y === b.y + b.h - 2;
          let t: THREE.Texture = tex.roof[b.roof];
          if (front) t = x === b.doorX ? tex.door[b.wall] : tex.wall[b.wall];
          else if (upperFront) t = tex.wall[b.wall];
          place(t, x, y, 0.2);
        }
      }
    }
    this.playerMesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: tex.character.down[0], transparent: true }));
    this.playerMesh.position.z = 0.5;
    this.scene.add(this.playerMesh);

    this.overlay = new THREE.Mesh(
      new THREE.PlaneGeometry(viewW + 2, viewH + 2),
      new THREE.MeshBasicMaterial({ color: '#0b1640', transparent: true, opacity: 0 }),
    );
    this.overlay.position.z = 5;
    this.scene.add(this.overlay);

    const glowMat = () =>
      new THREE.MeshBasicMaterial({ map: tex.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
    for (const c of map.cellsOf('lamp')) {
      const g = new THREE.Mesh(new THREE.PlaneGeometry(4, 4), glowMat());
      g.position.set(c.x + 0.5, -(c.y + 0.3), 6);
      this.scene.add(g);
      this.glows.push(g);
    }
    for (const b of map.buildings) {
      for (let x = b.x; x < b.x + b.w; x++) {
        if (x === b.doorX) continue;
        const g = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), glowMat());
        g.position.set(x + 0.5, -(b.y + b.h - 1 + 0.45), 6);
        this.scene.add(g);
        this.glows.push(g);
      }
    }
  }

  update(player: Player, night: number): void {
    const px = player.renderX + 0.5;
    const py = -(player.renderY + 0.5);
    this.playerMesh.position.x = px;
    this.playerMesh.position.y = py + 0.15;
    this.playerMesh.material.map = this.tex.character[player.facing][player.walkPhase];
    const snap = (v: number) => Math.round(v * 16) / 16;
    this.camera.position.set(snap(px), snap(py), 10);
    this.overlay.position.x = this.camera.position.x;
    this.overlay.position.y = this.camera.position.y;
    this.overlay.material.opacity = 0.62 * night;
    for (const g of this.glows) g.material.opacity = night;
  }

  draw(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }
}

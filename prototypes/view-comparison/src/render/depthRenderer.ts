import * as THREE from 'three';
import type { Building, GridMap, TileKind } from '../game/map';
import type { Player } from '../game/player';
import type { Textures } from './textures';
import type { ViewRenderer } from './types';

const storyHeight = 1.1;
const roofRise = 0.9;
const overhang = 0.15;

function repeated(t: THREE.Texture, u: number, v: number): THREE.Texture {
  const c = t.clone();
  c.repeat.set(u, v);
  c.needsUpdate = true;
  return c;
}

const dayAmbient = new THREE.Color('#ffffff');
const nightAmbient = new THREE.Color('#41508f');
const daySun = new THREE.Color('#fff4e0');
const nightSun = new THREE.Color('#6d7fc4');
const daySky = new THREE.Color('#9fd3f0');
const nightSky = new THREE.Color('#0b1026');

export class DepthRenderer implements ViewRenderer {
  readonly label = '2.5D';
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(35, 4 / 3, 0.1, 200);
  private readonly ambient = new THREE.AmbientLight('#ffffff', 1.1);
  private readonly sun = new THREE.DirectionalLight('#ffffff', 1.6);
  private readonly sprite: THREE.Sprite;
  private readonly lampPools: THREE.MeshBasicMaterial[] = [];
  private readonly lampHeads: THREE.MeshLambertMaterial[] = [];
  private readonly glows: THREE.SpriteMaterial[] = [];

  constructor(map: GridMap, private readonly tex: Textures) {
    this.scene.background = daySky.clone();
    this.scene.add(this.ambient);
    this.sun.position.set(-6, 12, 8);
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);

    const ground: Record<TileKind, THREE.Texture> = {
      grass: tex.grass,
      flower: tex.flower,
      road: tex.road,
      water: tex.water,
      tree: tex.grass,
      lamp: tex.grass,
    };
    const plane = new THREE.PlaneGeometry(1, 1);
    plane.rotateX(-Math.PI / 2);
    const mats = new Map<THREE.Texture, THREE.MeshLambertMaterial>();
    const groundMat = (t: THREE.Texture) => {
      let m = mats.get(t);
      if (!m) {
        m = new THREE.MeshLambertMaterial({ map: t });
        mats.set(t, m);
      }
      return m;
    };
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const kind = map.tileAt(x, y);
        const mesh = new THREE.Mesh(plane, groundMat(ground[kind]));
        mesh.position.set(x + 0.5, kind === 'water' ? -0.12 : 0, y + 0.5);
        this.scene.add(mesh);
        if (kind === 'tree') this.addTree(x, y);
        if (kind === 'lamp') this.addLamp(x, y);
      }
    }
    for (const b of map.buildings) this.addBuilding(b);

    const spriteMat = new THREE.SpriteMaterial({ map: tex.character.down[0] });
    this.sprite = new THREE.Sprite(spriteMat);
    this.sprite.center.set(0.5, 0);
    this.sprite.scale.set(1, 1, 1);
    this.scene.add(this.sprite);
  }

  private addTree(x: number, y: number): void {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 6), new THREE.MeshLambertMaterial({ color: '#7a4a28', flatShading: true }));
    trunk.position.set(x + 0.5, 0.25, y + 0.5);
    const leafMat = new THREE.MeshLambertMaterial({ color: '#2f8a36', flatShading: true });
    const low = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.8, 7), leafMat);
    low.position.set(x + 0.5, 0.75, y + 0.5);
    const high = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.7, 7), leafMat);
    high.position.set(x + 0.5, 1.15, y + 0.5);
    this.scene.add(trunk, low, high);
  }

  private addLamp(x: number, y: number): void {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), new THREE.MeshLambertMaterial({ color: '#45454f' }));
    post.position.set(x + 0.5, 0.65, y + 0.5);
    const headMat = new THREE.MeshLambertMaterial({ color: '#2e2e36', emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0 });
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.28), headMat);
    head.position.set(x + 0.5, 1.35, y + 0.5);
    const glowMat = new THREE.SpriteMaterial({ map: this.tex.glow, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(x + 0.5, 1.35, y + 0.5);
    glow.scale.set(1.6, 1.6, 1);
    const poolMat = new THREE.MeshBasicMaterial({ map: this.tex.glow, color: '#ffcf80', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5), poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x + 0.5, 0.02, y + 0.5);
    this.scene.add(post, head, glow, pool);
    this.lampPools.push(poolMat);
    this.lampHeads.push(headMat);
    this.glows.push(glowMat);
  }

  private addBuilding(b: Building): void {
    const height = b.stories * storyHeight;
    const wallTex = b.wall === 'plaster' ? this.tex.wall.plaster : this.tex.wall.brick;
    const sideTex = b.wall === 'plaster' ? this.tex.wallPlain.plaster : this.tex.wallPlain.brick;
    const front = new THREE.MeshLambertMaterial({ map: repeated(wallTex, b.w, b.stories) });
    const side = new THREE.MeshLambertMaterial({ map: repeated(sideTex, b.h, b.stories) });
    const top = new THREE.MeshLambertMaterial({ color: '#6a5a4a' });
    const box = new THREE.Mesh(new THREE.BoxGeometry(b.w, height, b.h), [side, side, top, top, front, front]);
    const cx = b.x + b.w / 2;
    const cz = b.y + b.h / 2;
    box.position.set(cx, height / 2, cz);
    this.scene.add(box);

    const half = b.h / 2 + overhang;
    const slopeLen = Math.hypot(half, roofRise);
    const angle = Math.atan2(roofRise, half);
    const roofMat = new THREE.MeshLambertMaterial({ map: repeated(this.tex.roof[b.roof], b.w + overhang * 2, Math.ceil(slopeLen)) });
    for (const dir of [1, -1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(b.w + overhang * 2, 0.06, slopeLen), roofMat);
      slope.position.set(cx, height + roofRise / 2, cz + (dir * half) / 2);
      slope.rotation.x = dir * angle;
      this.scene.add(slope);
    }
    const gable = new THREE.Shape();
    gable.moveTo(-b.h / 2, 0);
    gable.lineTo(b.h / 2, 0);
    gable.lineTo(0, roofRise * (b.h / 2) / half);
    gable.closePath();
    const gableGeo = new THREE.ShapeGeometry(gable);
    gableGeo.rotateY(Math.PI / 2);
    const gableMat = new THREE.MeshLambertMaterial({ color: b.wall === 'plaster' ? '#e0d2b4' : '#9a5236', side: THREE.DoubleSide });
    for (const end of [b.x, b.x + b.w]) {
      const g = new THREE.Mesh(gableGeo, gableMat);
      g.position.set(end, height, cz);
      this.scene.add(g);
    }

    for (let s = 0; s < b.stories; s++) {
      for (let x = b.x; x < b.x + b.w; x++) {
        if (s === 0 && x === b.doorX) continue;
        const glowMat = new THREE.SpriteMaterial({ map: this.tex.glow, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, color: '#ffc870' });
        const glow = new THREE.Sprite(glowMat);
        glow.position.set(x + 0.5, s * storyHeight + 0.6, b.y + b.h + 0.15);
        glow.scale.set(1.1, 1.1, 1);
        this.scene.add(glow);
        this.glows.push(glowMat);
      }
    }

    const doorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshLambertMaterial({ map: this.tex.door[b.wall] }));
    doorMesh.position.set(b.doorX + 0.5, 0.5, b.y + b.h + 0.01);
    this.scene.add(doorMesh);
  }

  update(player: Player, night: number): void {
    const px = player.renderX + 0.5;
    const pz = player.renderY + 0.5;
    this.sprite.position.set(px, 0, pz);
    this.sprite.material.map = this.tex.character[player.facing][player.walkPhase];
    const target = new THREE.Vector3(px, 0, pz - 0.5);
    this.camera.position.set(px, 19, pz + 15.5);
    this.camera.lookAt(target);
    this.sun.target.position.copy(target);
    this.sun.position.set(px - 6, 12, pz + 8);

    this.ambient.color.copy(dayAmbient).lerp(nightAmbient, night);
    this.ambient.intensity = 1.1 - 0.55 * night;
    this.sun.color.copy(daySun).lerp(nightSun, night);
    this.sun.intensity = 1.6 - 1.25 * night;
    (this.scene.background as THREE.Color).copy(daySky).lerp(nightSky, night);
    for (const m of this.lampPools) m.opacity = 0.55 * night;
    for (const m of this.lampHeads) m.emissiveIntensity = 1.5 * night;
    for (const g of this.glows) g.opacity = night;
  }

  draw(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera);
  }
}

import * as THREE from 'three';
import type { Game } from '../game/game.ts';
import type { BitmapFont } from './bitmapFont.ts';
import { MapScene } from './mapScene.ts';
import { UiRenderer } from './ui/uiRenderer.ts';
import { characterTexture, symbolTexture, type Textures } from './textures.ts';

export const screenWidth = 320;
export const screenHeight = 240;

const dayAmbient = new THREE.Color('#ffffff');
const nightAmbient = new THREE.Color('#41508f');
const daySun = new THREE.Color('#fff4e0');
const nightSun = new THREE.Color('#6d7fc4');
const daySky = new THREE.Color('#9fd3f0');
const nightSky = new THREE.Color('#0b1026');
const indoorBackground = new THREE.Color('#1a1410');
const lampOff = new THREE.Color('#3a3a42');
const lampOn = new THREE.Color('#ffe9a0');

export class WorldRenderer {
  readonly renderer: THREE.WebGLRenderer;
  private readonly tex: Textures;
  private readonly camera = new THREE.PerspectiveCamera(35, screenWidth / screenHeight, 0.1, 200);
  private readonly ambient = new THREE.AmbientLight('#ffffff', 1.1);
  private readonly sun = new THREE.DirectionalLight('#ffffff', 1.6);
  private readonly scenes = new Map<string, MapScene>();
  private readonly ui: UiRenderer;

  constructor(canvasParent: HTMLElement, tex: Textures, font: BitmapFont) {
    this.tex = tex;
    this.ui = new UiRenderer(screenWidth, screenHeight, font);
    this.renderer = new THREE.WebGLRenderer({ antialias: false });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(screenWidth, screenHeight, false);
    const screen = document.createElement('div');
    screen.id = 'screen';
    screen.append(this.renderer.domElement, this.ui.canvas);
    canvasParent.appendChild(screen);
  }

  resize(cssScale: number, pixelRatio: number): void {
    this.renderer.domElement.style.width = `${screenWidth * cssScale}px`;
    this.renderer.domElement.style.height = `${screenHeight * cssScale}px`;
    this.ui.resize(cssScale, pixelRatio);
  }

  private sceneFor(game: Game): MapScene {
    const map = game.map;
    let s = this.scenes.get(map.map.id);
    if (!s) {
      s = new MapScene(map, this.tex);
      this.scenes.set(map.map.id, s);
    }
    return s;
  }

  render(game: Game): void {
    const s = this.sceneFor(game);
    const view = game.playerView();
    const px = view.x + 0.5;
    const pz = view.y + 0.5;
    s.player.position.set(px, 0, pz);
    s.player.material.map = characterTexture(this.tex, 'hero', view.facing, view.walkPhase);
    for (const npc of game.map.map.npcs) {
      const sprite = s.npcs.get(npc.id);
      if (sprite) sprite.material.map = characterTexture(this.tex, npc.look, game.npcFacingOf(npc.id) ?? npc.facing, 0);
    }

    const views = game.symbolViews();
    const live = new Set(views.map((v) => v.id));
    for (const [id, sprite] of s.symbols) {
      if (live.has(id)) continue;
      s.scene.remove(sprite);
      sprite.material.dispose();
      s.symbols.delete(id);
    }
    for (const v of views) {
      let sprite = s.symbols.get(v.id);
      if (!sprite) {
        sprite = new THREE.Sprite(new THREE.SpriteMaterial());
        sprite.center.set(0.5, 0);
        s.symbols.set(v.id, sprite);
        s.scene.add(sprite);
      }
      sprite.material.map = v.kind === 'police' ? characterTexture(this.tex, 'police', v.facing, v.walkPhase) : symbolTexture(this.tex, v.kind, v.facing, v.walkPhase);
      sprite.position.set(v.x + 0.5, 0, v.y + 0.5);
    }

    const target = new THREE.Vector3(px, 0, pz - 0.5);
    this.camera.position.set(px, 19, pz + 15.5);
    this.camera.lookAt(target);
    this.sun.target.position.copy(target);
    this.sun.position.set(px - 6, 12, pz + 8);
    s.scene.add(this.ambient, this.sun, this.sun.target);

    const night = game.night * (s.indoor ? 0.35 : 1);
    this.ambient.color.copy(dayAmbient).lerp(nightAmbient, night);
    this.ambient.intensity = 1.1 - 0.55 * night;
    this.sun.color.copy(daySun).lerp(nightSun, night);
    this.sun.intensity = 1.6 - 1.25 * night;
    s.scene.background = s.indoor ? indoorBackground : daySky.clone().lerp(nightSky, night);
    for (const m of s.glowMaterials) m.opacity = night;
    s.lampHead.color.copy(lampOff).lerp(lampOn, night);

    if (!game.inBattle) this.renderer.render(s.scene, this.camera);

    this.ui.render(game.ui(), Math.floor(game.ticks / 30) % 2 === 0);
  }
}

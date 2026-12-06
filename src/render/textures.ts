import * as THREE from 'three';
import type { Dir } from '../game/types.ts';
import type { Terrain } from '../game/map/types.ts';

type Pixel = (x: number, y: number, c: string) => void;
type Painter = (px: Pixel, rand: () => number) => void;

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function context2d(canvas: HTMLCanvasElement, settings?: CanvasRenderingContext2DSettings): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', settings);
  if (!ctx) throw new Error('2D canvas を作れない');
  return ctx;
}

function paint(w: number, h: number, seed: number, painter: Painter): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = context2d(canvas);
  painter((x, y, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
  }, seeded(seed));
  return canvas;
}

export function pixelTexture(canvas: HTMLCanvasElement, repeat?: readonly [number, number]): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (repeat) tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

function rect(px: (x: number, y: number, c: string) => void, x0: number, y0: number, w: number, h: number, c: string): void {
  for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) px(x, y, c);
}

function noise(px: (x: number, y: number, c: string) => void, rand: () => number, base: string, dark: string, light: string, amount: number): void {
  rect(px, 0, 0, 16, 16, base);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const r = rand();
      if (r < amount) px(x, y, dark);
      else if (r > 1 - amount) px(x, y, light);
    }
  }
}

function grass(): HTMLCanvasElement {
  return paint(16, 16, 11, (px, rand) => {
    noise(px, rand, '#5fae45', '#4c9638', '#78c25a', 0.12);
    for (let i = 0; i < 4; i++) {
      const x = Math.floor(rand() * 15);
      const y = Math.floor(rand() * 14) + 1;
      px(x, y, '#3f8530');
      px(x + 1, y - 1, '#3f8530');
    }
  });
}

function flower(): HTMLCanvasElement {
  return paint(16, 16, 11, (px, rand) => {
    noise(px, rand, '#5fae45', '#4c9638', '#78c25a', 0.12);
    const spots: [number, number, string][] = [[3, 3, '#f4e04d'], [11, 4, '#f06a8a'], [6, 10, '#ffffff'], [12, 12, '#f4e04d']];
    for (const [x, y, c] of spots) {
      px(x, y - 1, c);
      px(x - 1, y, c);
      px(x + 1, y, c);
      px(x, y + 1, c);
      px(x, y, '#e8a23a');
    }
  });
}

function road(): HTMLCanvasElement {
  return paint(16, 16, 23, (px, rand) => {
    noise(px, rand, '#8a8a92', '#7a7a82', '#9a9aa2', 0.1);
    for (let x = 0; x < 16; x++) px(x, 15, '#7a7a82');
  });
}

function water(): HTMLCanvasElement {
  return paint(16, 16, 5, (px, rand) => {
    noise(px, rand, '#3d7fd6', '#3572c4', '#4a8de0', 0.05);
    for (const [x, y] of [[2, 4], [9, 9], [4, 13]]) {
      for (let i = 0; i < 4; i++) px(x + i, y, '#9cc8f5');
    }
  });
}

const roofColors = {
  red: ['#b5413a', '#8f2f2a', '#d0574e'],
  blue: ['#3f5fb0', '#2f4a8c', '#5878c8'],
  green: ['#3f8a5a', '#2f6c46', '#56a472'],
} as const;

function roof(kind: keyof typeof roofColors): HTMLCanvasElement {
  const [base, dark, light] = roofColors[kind];
  return paint(16, 16, 3, (px) => {
    rect(px, 0, 0, 16, 16, base);
    for (let y = 0; y < 16; y += 4) {
      for (let x = 0; x < 16; x++) px(x, y + 3, dark);
      const off = (y / 4) % 2 === 0 ? 0 : 4;
      for (let x = off; x < 16; x += 8) for (let yy = y; yy < y + 3; yy++) px(x, yy, dark);
      for (let x = 0; x < 16; x++) if ((x + off) % 8 === 2) px(x, y, light);
    }
  });
}

function wall(kind: 'plaster' | 'brick', withWindow: boolean): HTMLCanvasElement {
  return paint(16, 16, 9, (px, rand) => {
    if (kind === 'plaster') {
      noise(px, rand, '#e8dcc0', '#d8cbae', '#f2e8d2', 0.06);
    } else {
      rect(px, 0, 0, 16, 16, '#a65a3c');
      for (let y = 0; y < 16; y += 4) {
        for (let x = 0; x < 16; x++) px(x, y + 3, '#7f4029');
        const off = (y / 4) % 2 === 0 ? 0 : 4;
        for (let x = off; x < 16; x += 8) for (let yy = y; yy < y + 3; yy++) px(x, yy, '#7f4029');
      }
    }
    if (withWindow) {
      rect(px, 4, 4, 8, 7, '#5a4632');
      rect(px, 5, 5, 6, 5, '#6fb4e8');
      rect(px, 5, 5, 2, 2, '#c8e6fa');
      rect(px, 7, 5, 1, 5, '#5a4632');
      rect(px, 5, 7, 6, 1, '#5a4632');
    }
  });
}

function door(kind: 'plaster' | 'brick'): HTMLCanvasElement {
  return paint(16, 16, 9, (px, rand) => {
    if (kind === 'plaster') noise(px, rand, '#e8dcc0', '#d8cbae', '#f2e8d2', 0.06);
    else rect(px, 0, 0, 16, 16, '#a65a3c');
    rect(px, 3, 2, 10, 14, '#4a3422');
    rect(px, 4, 3, 8, 13, '#8a5a34');
    rect(px, 4, 3, 8, 1, '#a8703f');
    px(10, 10, '#f4d35e');
  });
}

interface Look {
  readonly hair: string;
  readonly shirt: string;
  readonly pants: string;
  readonly skin?: string;
  readonly cap?: string;
}

export const looks: Readonly<Record<string, Look>> = {
  hero: { hair: '#3a2a22', shirt: '#d64545', pants: '#3a4f8c' },
  villager: { hair: '#6a4a2a', shirt: '#4f9a4a', pants: '#5a4a3a' },
  elder: { hair: '#c8c8c8', shirt: '#7a5a9a', pants: '#4a4a5a' },
  clerk: { hair: '#2a2a2a', shirt: '#f0f0e8', pants: '#3a3a3a' },
  police: { hair: '#2a2a2a', shirt: '#2f4a8a', pants: '#1f2f5a', cap: '#1a2a5a' },
};

function characterCanvas(look: Look, facing: Dir, phase: number): HTMLCanvasElement {
  return paint(16, 16, 1, (px) => {
    const skin = look.skin ?? '#f5c9a0';
    const hair = look.hair;
    const shirt = look.shirt;
    const pants = look.pants;
    const outline = '#1e1e28';
    rect(px, 4, 1, 8, 7, outline);
    rect(px, 5, 2, 6, 5, skin);
    rect(px, 5, 1, 6, 2, hair);
    if (facing === 'up') rect(px, 5, 2, 6, 5, hair);
    if (facing === 'left') rect(px, 8, 2, 3, 5, hair);
    if (facing === 'right') rect(px, 5, 2, 3, 5, hair);
    if (facing === 'down') {
      px(6, 4, outline);
      px(9, 4, outline);
    }
    if (facing === 'left') px(6, 4, outline);
    if (facing === 'right') px(9, 4, outline);
    rect(px, 4, 8, 8, 5, outline);
    rect(px, 5, 8, 6, 4, shirt);
    const legShift = phase === 1 ? 1 : 0;
    rect(px, 5, 12, 2, 3 + (facing === 'up' || facing === 'down' ? legShift : 0), pants);
    rect(px, 9, 12, 2, 3 + (facing === 'up' || facing === 'down' ? 1 - legShift : 0), pants);
    if (look.cap) rect(px, 4, 0, 8, 2, look.cap);
  });
}

export const symbolKinds = ['beast', 'humanoid', 'machine'] as const;
export type SymbolLook = (typeof symbolKinds)[number];

function symbolCanvas(kind: SymbolLook, facing: Dir, phase: number): HTMLCanvasElement {
  return paint(16, 16, 1, (px) => {
    const flip = facing === 'left';
    const p: Pixel = (x, y, c) => px(flip ? 15 - x : x, y, c);
    const shadow = '#1c1424';
    const body = '#3a2c48';
    const eye = '#ff5a5a';
    if (kind === 'beast') {
      rect(p, 2, 6, 11, 6, shadow);
      rect(p, 3, 7, 9, 4, body);
      rect(p, 10, 3, 5, 5, shadow);
      rect(p, 11, 4, 3, 3, body);
      p(11, 2, shadow);
      p(14, 2, shadow);
      if (facing !== 'up') p(13, 5, eye);
      rect(p, 0, 6, 3, 1, shadow);
      const a = phase === 1 ? 1 : 0;
      rect(p, 3 + a, 12, 2, 3, shadow);
      rect(p, 9 - a, 12, 2, 3, shadow);
      return;
    }
    if (kind === 'humanoid') {
      rect(p, 5, 1, 6, 6, shadow);
      rect(p, 6, 2, 4, 4, body);
      if (facing !== 'up') {
        p(7, 4, eye);
        p(9, 4, eye);
      }
      rect(p, 4, 7, 8, 6, shadow);
      rect(p, 5, 8, 6, 4, body);
      const a = phase === 1 ? 1 : 0;
      rect(p, 5, 13, 2, 2 + a, shadow);
      rect(p, 9, 13, 2, 3 - a, shadow);
      return;
    }
    const metal = '#5a6272';
    const dark = '#2a2f3a';
    rect(p, 3, 4, 10, 8, dark);
    rect(p, 4, 5, 8, 6, metal);
    rect(p, 7, 1, 2, 3, dark);
    p(7, 0, '#ffd23a');
    if (facing !== 'up') rect(p, 6, 7, 4, 2, '#ffd23a');
    const a = phase === 1 ? 1 : 0;
    rect(p, 2, 12 + a, 4, 2, dark);
    rect(p, 10, 13 - a, 4, 2, dark);
  });
}

function floor(): HTMLCanvasElement {
  return paint(16, 16, 31, (px, rand) => {
    noise(px, rand, '#b88a58', '#a87a4a', '#c89a68', 0.08);
    for (let x = 0; x < 16; x++) {
      px(x, 7, '#8f6436');
      px(x, 15, '#8f6436');
    }
    px(5, 3, '#8f6436');
    px(12, 11, '#8f6436');
  });
}

function innerWall(): HTMLCanvasElement {
  return paint(16, 16, 33, (px, rand) => {
    noise(px, rand, '#e6d8c0', '#d6c8ae', '#f0e6d4', 0.05);
    for (let x = 0; x < 16; x++) px(x, 13, '#9a7a56');
    for (let y = 14; y < 16; y++) for (let x = 0; x < 16; x++) px(x, y, '#7a5a3a');
  });
}

function glow(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = context2d(canvas);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,230,160,0.9)');
  g.addColorStop(0.4, 'rgba(255,200,110,0.35)');
  g.addColorStop(1, 'rgba(255,180,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTiles(): Record<Terrain, HTMLCanvasElement> {
  return { grass: grass(), flower: flower(), road: road(), water: water(), floor: floor(), wall: innerWall() };
}

export function createTextures() {
  const directions: Dir[] = ['up', 'down', 'left', 'right'];
  const character: Record<string, Record<Dir, THREE.CanvasTexture[]>> = {};
  for (const [name, look] of Object.entries(looks)) {
    const set: Partial<Record<Dir, THREE.CanvasTexture[]>> = {};
    for (const d of directions) set[d] = [pixelTexture(characterCanvas(look, d, 0)), pixelTexture(characterCanvas(look, d, 1))];
    character[name] = { up: set.up ?? [], down: set.down ?? [], left: set.left ?? [], right: set.right ?? [] };
  }
  const symbol: Record<string, Record<Dir, THREE.CanvasTexture[]>> = {};
  for (const kind of symbolKinds) {
    const set: Partial<Record<Dir, THREE.CanvasTexture[]>> = {};
    for (const d of directions) set[d] = [pixelTexture(symbolCanvas(kind, d, 0)), pixelTexture(symbolCanvas(kind, d, 1))];
    symbol[kind] = { up: set.up ?? [], down: set.down ?? [], left: set.left ?? [], right: set.right ?? [] };
  }
  return {
    symbol,
    tiles: createTiles(),
    roof: { red: roof('red'), blue: roof('blue'), green: roof('green') },
    wall: { plaster: wall('plaster', true), brick: wall('brick', true) },
    wallPlain: { plaster: wall('plaster', false), brick: wall('brick', false) },
    door: { plaster: pixelTexture(door('plaster')), brick: pixelTexture(door('brick')) },
    innerWall: pixelTexture(innerWall()),
    character,
    glow: glow(),
  };
}

export type Textures = ReturnType<typeof createTextures>;

export function characterTexture(tex: Textures, look: string, facing: Dir, phase: number): THREE.CanvasTexture | null {
  return tex.character[look]?.[facing][phase] ?? tex.character['hero']?.[facing][phase] ?? null;
}

export function symbolTexture(tex: Textures, kind: string, facing: Dir, phase: number): THREE.CanvasTexture | null {
  return tex.symbol[kind]?.[facing][phase] ?? null;
}

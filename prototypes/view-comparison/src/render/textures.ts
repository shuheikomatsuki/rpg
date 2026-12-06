import * as THREE from 'three';
import type { Dir } from '../game/player';

type Painter = (px: (x: number, y: number, c: string) => void, rand: () => number) => void;

function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function finish(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function paint(w: number, h: number, seed: number, painter: Painter): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  painter((x, y, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 1, 1);
  }, seeded(seed));
  return finish(canvas);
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

function grass(): THREE.CanvasTexture {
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

function flower(): THREE.CanvasTexture {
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

function road(): THREE.CanvasTexture {
  return paint(16, 16, 23, (px, rand) => {
    noise(px, rand, '#8a8a92', '#7a7a82', '#9a9aa2', 0.1);
    for (let x = 0; x < 16; x++) px(x, 15, '#7a7a82');
  });
}

function water(): THREE.CanvasTexture {
  return paint(16, 16, 5, (px, rand) => {
    noise(px, rand, '#3d7fd6', '#3572c4', '#4a8de0', 0.05);
    for (const [x, y] of [[2, 4], [9, 9], [4, 13]]) {
      for (let i = 0; i < 4; i++) px(x + i, y, '#9cc8f5');
    }
  });
}

function tree2d(): THREE.CanvasTexture {
  return paint(16, 16, 7, (px) => {
    rect(px, 6, 11, 4, 5, '#7a4a28');
    rect(px, 7, 11, 1, 5, '#94603a');
    for (let y = 0; y < 13; y++) {
      for (let x = 0; x < 16; x++) {
        const dx = x - 7.5;
        const dy = y - 6;
        const d = dx * dx + dy * dy;
        if (d < 46) px(x, y, d < 30 && dx < 1 && dy < 1 ? '#3f9a3c' : '#2e7a2e');
        if (d < 12 && dx < 0 && dy < 0) px(x, y, '#5cb84f');
      }
    }
  });
}

function lamp2d(): THREE.CanvasTexture {
  return paint(16, 16, 1, (px) => {
    rect(px, 7, 4, 2, 11, '#4a4a52');
    rect(px, 6, 14, 4, 2, '#3a3a42');
    rect(px, 5, 1, 6, 3, '#2e2e36');
    rect(px, 6, 2, 4, 2, '#ffe9a0');
  });
}

const roofColors = {
  red: ['#b5413a', '#8f2f2a', '#d0574e'],
  blue: ['#3f5fb0', '#2f4a8c', '#5878c8'],
  green: ['#3f8a5a', '#2f6c46', '#56a472'],
} as const;

function roof(kind: keyof typeof roofColors): THREE.CanvasTexture {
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

function wall(kind: 'plaster' | 'brick', withWindow: boolean): THREE.CanvasTexture {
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

function door(kind: 'plaster' | 'brick'): THREE.CanvasTexture {
  return paint(16, 16, 9, (px, rand) => {
    if (kind === 'plaster') noise(px, rand, '#e8dcc0', '#d8cbae', '#f2e8d2', 0.06);
    else rect(px, 0, 0, 16, 16, '#a65a3c');
    rect(px, 3, 2, 10, 14, '#4a3422');
    rect(px, 4, 3, 8, 13, '#8a5a34');
    rect(px, 4, 3, 8, 1, '#a8703f');
    px(10, 10, '#f4d35e');
  });
}

function character(facing: Dir, phase: number): THREE.CanvasTexture {
  return paint(16, 16, 1, (px) => {
    const skin = '#f5c9a0';
    const hair = '#3a2a22';
    const shirt = '#d64545';
    const pants = '#3a4f8c';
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
    rect(px, 5, 15, 6, 1, 'rgba(0,0,0,0)');
  });
}

function glow(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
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

export function createTextures() {
  const dirs: Dir[] = ['up', 'down', 'left', 'right'];
  const characterFrames = Object.fromEntries(dirs.map((d) => [d, [character(d, 0), character(d, 1)]])) as Record<Dir, THREE.CanvasTexture[]>;
  return {
    grass: grass(),
    flower: flower(),
    road: road(),
    water: water(),
    tree2d: tree2d(),
    lamp2d: lamp2d(),
    roof: { red: roof('red'), blue: roof('blue'), green: roof('green') },
    wall: { plaster: wall('plaster', true), brick: wall('brick', true) },
    wallPlain: { plaster: wall('plaster', false), brick: wall('brick', false) },
    door: { plaster: door('plaster'), brick: door('brick') },
    character: characterFrames,
    glow: glow(),
  };
}

export type Textures = ReturnType<typeof createTextures>;

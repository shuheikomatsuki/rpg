import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { createWorld } from '../content/world.ts';
import type { PropKind, Terrain } from '../src/game/map/types.ts';

const cell = 8;
type Rgb = readonly [number, number, number];

const propColors: Record<PropKind, Rgb> = { tree: [24, 92, 36], lamp: [255, 214, 96], sign: [150, 96, 48] };

const terrainColor: Record<Terrain, Rgb> = {
  grass: [95, 174, 69],
  flower: [150, 200, 100],
  road: [138, 138, 138],
  water: [59, 127, 208],
  floor: [176, 136, 80],
  wall: [90, 74, 58],
};
const roofColor: Record<string, Rgb> = { red: [178, 58, 48], blue: [58, 86, 168], green: [56, 122, 74] };

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body) >>> 0);
  return Buffer.concat([length, body, crc]);
}

function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    Buffer.from(rgb.buffer, rgb.byteOffset + y * width * 3, width * 3).copy(raw, y * (width * 3 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

mkdirSync('artifacts/maps', { recursive: true });
for (const query of createWorld().all()) {
  const map = query.map;
  const w = map.width * cell;
  const h = map.height * cell;
  const rgb = new Uint8Array(w * h * 3);
  const fill = (x0: number, y0: number, x1: number, y1: number, c: Rgb) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) rgb.set(c, (y * w + x) * 3);
  };
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) fill(x * cell, y * cell, (x + 1) * cell, (y + 1) * cell, terrainColor[map.terrain[query.index(x, y)] ?? 'grass']);
  }
  for (const b of map.buildings) {
    fill(b.at[0] * cell, b.at[1] * cell, (b.at[0] + b.size[0]) * cell, (b.at[1] + b.size[1]) * cell, roofColor[b.roof] ?? [120, 120, 120]);
  }
  for (const p of map.props) {
    const c = propColors[p.kind];
    fill(p.at[0] * cell + 1, p.at[1] * cell + 1, (p.at[0] + 1) * cell - 1, (p.at[1] + 1) * cell - 1, c);
  }
  for (const d of map.doors) fill(d.at[0] * cell + 2, d.at[1] * cell + 2, (d.at[0] + 1) * cell - 2, (d.at[1] + 1) * cell - 2, [230, 40, 40]);
  writeFileSync(`artifacts/maps/${map.id}.png`, encodePng(w, h, rgb));
}
console.log('マップの全体図: artifacts/maps/ に出力');

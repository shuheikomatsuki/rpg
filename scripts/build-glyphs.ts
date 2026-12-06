import { readFileSync, writeFileSync } from 'node:fs';
import { parse, type Path } from 'opentype.js';
import { charWidth, fontSize } from '../src/game/text/layout.ts';

const source = 'assets/fonts/DotGothic16-Regular.ttf';
export const glyphsPath = 'assets/fonts/glyphs.json';

type Segment = readonly [number, number, number, number];

function segmentsOf(path: Path): Segment[] {
  const segments: Segment[] = [];
  let startX = 0;
  let startY = 0;
  let x = 0;
  let y = 0;
  for (const c of path.commands) {
    if (c.type === 'M') {
      startX = c.x;
      startY = c.y;
      x = c.x;
      y = c.y;
    } else if (c.type === 'Z') {
      segments.push([x, y, startX, startY]);
      x = startX;
      y = startY;
    } else {
      segments.push([x, y, c.x, c.y]);
      x = c.x;
      y = c.y;
    }
  }
  return segments;
}

function inside(segments: readonly Segment[], px: number, py: number): boolean {
  let winding = 0;
  for (const [x0, y0, x1, y1] of segments) {
    if (y0 <= py && y1 > py) {
      if ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0) > 0) winding++;
    } else if (y0 > py && y1 <= py) {
      if ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0) < 0) winding--;
    }
  }
  return winding !== 0;
}

function main(): void {
  const buf = readFileSync(source);
  const font = parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const dot = font.unitsPerEm / fontSize;
  const cmap: unknown = font.tables['cmap'];
  const glyphIndexMap = typeof cmap === 'object' && cmap !== null && 'glyphIndexMap' in cmap ? cmap.glyphIndexMap : null;
  if (typeof glyphIndexMap !== 'object' || glyphIndexMap === null) throw new Error('フォントの文字の対応表（cmap）が読めない');
  const codes = Object.keys(glyphIndexMap)
    .map(Number)
    .filter((code) => code >= 0x20 && !(code >= 0x7f && code < 0xa0))
    .toSorted((a, b) => a - b);

  let chars = '';
  const bytes: number[] = [];
  const skipped: string[] = [];
  for (const code of codes) {
    const c = String.fromCodePoint(code);
    const glyph = font.charToGlyph(c);
    const width = Math.round(((glyph.advanceWidth ?? 0) / font.unitsPerEm) * fontSize);
    const box = glyph.getBoundingBox();
    const fits = box.y2 < 15 * dot && box.y1 > -2 * dot && box.x1 > -dot && box.x2 < width * dot;
    if (width !== charWidth(c) || !fits) {
      skipped.push(c);
      continue;
    }
    const segments = segmentsOf(glyph.getPath(0, 0, font.unitsPerEm));
    for (let row = 0; row < fontSize; row++) {
      const y = (row - 14) * dot;
      let bits = 0;
      for (let col = 0; col < fontSize; col++) {
        if (col < width && inside(segments, col * dot, y)) bits |= 1 << (15 - col);
      }
      bytes.push(bits >> 8, bits & 0xff);
    }
    chars += c;
  }
  const data = Buffer.from(bytes).toString('base64');
  writeFileSync(glyphsPath, `${JSON.stringify({ size: fontSize, chars, data })}\n`);
  console.log(`文字の画像: ${[...chars].length} 文字を ${glyphsPath} に出力（幅が合わないか枠からはみ出すため除いた文字 ${skipped.length}）`);
}

main();

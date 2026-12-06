import { charWidth } from '../game/text/layout.ts';
import type { PixelBuffer, Rgb } from './ui/pixelBuffer.ts';

export class BitmapFont {
  readonly size: number;
  private readonly bits: Uint8Array;
  private readonly index: Map<string, number>;

  constructor(size: number, chars: string, bits: Uint8Array) {
    this.size = size;
    this.bits = bits;
    this.index = new Map([...chars].map((c, i) => [c, i]));
  }

  static parse(json: unknown): BitmapFont {
    if (typeof json !== 'object' || json === null) throw new Error('文字の画像のデータが不正');
    const size = 'size' in json ? json.size : undefined;
    const chars = 'chars' in json ? json.chars : undefined;
    const data = 'data' in json ? json.data : undefined;
    if (typeof size !== 'number' || typeof chars !== 'string' || typeof data !== 'string') throw new Error('文字の画像のデータが不正');
    const binary = atob(data);
    const bits = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new BitmapFont(size, chars, bits);
  }

  has(c: string): boolean {
    return this.index.has(c);
  }

  draw(target: PixelBuffer, c: string, x: number, y: number, color: Rgb): void {
    const glyph = this.index.get(c);
    if (glyph === undefined) return;
    const rowBytes = Math.ceil(this.size / 8);
    const base = glyph * this.size * rowBytes;
    for (let row = 0; row < this.size; row++) {
      for (let col = 0; col < this.size; col++) {
        const byte = this.bits[base + row * rowBytes + (col >> 3)] ?? 0;
        if ((byte & (0x80 >> (col & 7))) !== 0) target.set(x + col, y + row, color);
      }
    }
  }

  text(target: PixelBuffer, text: string, x: number, y: number, color: Rgb, limit = Infinity): number {
    let cx = x;
    let n = 0;
    for (const c of text) {
      if (n >= limit) break;
      this.draw(target, c, cx, y, color);
      cx += charWidth(c);
      n++;
    }
    return cx - x;
  }
}

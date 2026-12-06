export type Rgb = readonly [number, number, number];

export class PixelBuffer {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  clear(): void {
    this.data.fill(0);
  }

  set(x: number, y: number, c: Rgb, alpha = 255): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const i = (y * this.width + x) * 4;
    this.data[i] = c[0];
    this.data[i + 1] = c[1];
    this.data[i + 2] = c[2];
    this.data[i + 3] = alpha;
  }

  fill(x: number, y: number, w: number, h: number, c: Rgb, alpha = 255): void {
    const x0 = Math.max(0, Math.round(x));
    const y0 = Math.max(0, Math.round(y));
    const x1 = Math.min(this.width, Math.round(x + w));
    const y1 = Math.min(this.height, Math.round(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) this.set(px, py, c, alpha);
    }
  }

  frame(x: number, y: number, w: number, h: number, bg: Rgb, border: Rgb): void {
    this.fill(x, y, w, h, bg);
    this.fill(x + 2, y + 2, w - 4, 1, border);
    this.fill(x + 2, y + h - 3, w - 4, 1, border);
    this.fill(x + 2, y + 2, 1, h - 4, border);
    this.fill(x + w - 3, y + 2, 1, h - 4, border);
  }

  sprite(rows: readonly string[], x: number, y: number, palette: Readonly<Record<string, Rgb>>): void {
    rows.forEach((row, dy) => {
      [...row].forEach((ch, dx) => {
        const c = palette[ch];
        if (c) this.set(x + dx, y + dy, c);
      });
    });
  }
}

import type { MessageView } from '../game/game.ts';
import { fontSize, messageLines, messageWidth } from '../game/text/layout.ts';
import { context2d } from './textures.ts';

export const fontFamily = 'DotGothic16';

const alphaThreshold = 128;

export function fontFor(unit: number): string {
  return `${fontSize * unit}px ${fontFamily}`;
}

export class MessageWindow {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly textCanvas: HTMLCanvasElement;
  private readonly textCtx: CanvasRenderingContext2D;
  private readonly baseWidth: number;
  private readonly baseHeight: number;
  private scale = 1;
  private drawn = '';

  constructor(baseWidth: number, baseHeight: number) {
    this.baseWidth = baseWidth;
    this.baseHeight = baseHeight;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'overlay';
    this.ctx = context2d(this.canvas);
    this.textCanvas = document.createElement('canvas');
    this.textCtx = context2d(this.textCanvas);
    this.resize(1, 1);
  }

  resize(cssScale: number, pixelRatio: number): void {
    this.scale = cssScale * pixelRatio;
    this.canvas.width = Math.round(this.baseWidth * this.scale);
    this.canvas.height = Math.round(this.baseHeight * this.scale);
    this.canvas.style.width = `${this.baseWidth * cssScale}px`;
    this.canvas.style.height = `${this.baseHeight * cssScale}px`;
    this.drawn = '';
  }

  update(view: MessageView | null, blinkOn: boolean): void {
    const more = view !== null && view.complete && view.page + 1 < view.pages;
    const key = view ? `${view.id}:${view.page}:${view.shown}:${more && blinkOn}:${this.canvas.width}` : `none:${this.canvas.width}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!view) return;

    const k = this.scale;
    const unit = k * 0.75 >= 1 ? Math.floor(k * 0.75) : k * 0.75;
    const pad = 12 * unit;
    const lineGap = 24 * unit;
    const w = Math.round(messageWidth * unit + pad * 2);
    const h = Math.round(96 * unit);
    const x = Math.round((this.canvas.width - w) / 2);
    const y = this.canvas.height - Math.round(8 * k) - h;
    const border = Math.max(1, Math.round(k));
    const inset = Math.round(2 * k);

    ctx.fillStyle = '#0c1030';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(x + inset, y + inset, w - inset * 2, border);
    ctx.fillRect(x + inset, y + h - inset - border, w - inset * 2, border);
    ctx.fillRect(x + inset, y + inset, border, h - inset * 2);
    ctx.fillRect(x + w - inset - border, y + inset, border, h - inset * 2);
    ctx.drawImage(this.renderText(view, w, h, unit, pad, lineGap), x, y);
    if (more && blinkOn) {
      const size = Math.max(1, Math.round(unit * 1.5));
      const cx = x + Math.round(w / 2);
      const top = y + h - Math.round(pad) - size * 4;
      for (let i = 0; i < 4; i++) ctx.fillRect(cx - size * (4 - i), top + size * i, size * (8 - i * 2), size);
    }
  }

  private renderText(view: MessageView, w: number, h: number, unit: number, pad: number, lineGap: number): HTMLCanvasElement {
    this.textCanvas.width = w;
    this.textCanvas.height = h;
    const ctx = this.textCtx;
    ctx.clearRect(0, 0, w, h);
    ctx.font = fontFor(unit);
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    let left = view.shown;
    view.lines.slice(0, messageLines).forEach((line, i) => {
      const chars = [...line];
      const part = chars.slice(0, Math.max(0, left)).join('');
      left -= chars.length;
      if (part) ctx.fillText(part, Math.round(pad), Math.round(pad + i * lineGap));
    });
    if (!Number.isInteger(unit)) return this.textCanvas;
    const image = ctx.getImageData(0, 0, w, h);
    const d = image.data;
    for (let i = 3; i < d.length; i += 4) {
      const on = (d[i] ?? 0) >= alphaThreshold;
      d[i - 3] = 255;
      d[i - 2] = 255;
      d[i - 1] = 255;
      d[i] = on ? 255 : 0;
    }
    ctx.putImageData(image, 0, 0);
    return this.textCanvas;
  }
}

import type { MessageView } from '../game/game.ts';
import { charWidth, messageLines, messageWidth } from '../game/text/layout.ts';
import type { BitmapFont } from './bitmapFont.ts';
import { context2d } from './textures.ts';

const pad = 12;
const lineGap = 24;
const boxHeight = 96;

export class MessageWindow {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly textCanvas: HTMLCanvasElement;
  private readonly textCtx: CanvasRenderingContext2D;
  private readonly font: BitmapFont;
  private readonly baseWidth: number;
  private readonly baseHeight: number;
  private scale = 1;
  private drawn = '';

  constructor(baseWidth: number, baseHeight: number, font: BitmapFont) {
    this.baseWidth = baseWidth;
    this.baseHeight = baseHeight;
    this.font = font;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'overlay';
    this.ctx = context2d(this.canvas);
    this.textCanvas = document.createElement('canvas');
    this.textCanvas.width = messageWidth + pad * 2;
    this.textCanvas.height = boxHeight;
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
    const w = Math.round(this.textCanvas.width * unit);
    const h = Math.round(boxHeight * unit);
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
    ctx.imageSmoothingEnabled = !Number.isInteger(unit);
    ctx.drawImage(this.renderText(view, more && blinkOn), x, y, w, h);
  }

  private renderText(view: MessageView, arrow: boolean): HTMLCanvasElement {
    const ctx = this.textCtx;
    const image = ctx.createImageData(this.textCanvas.width, this.textCanvas.height);
    let left = view.shown;
    view.lines.slice(0, messageLines).forEach((line, i) => {
      let cx = pad;
      for (const c of line) {
        if (left <= 0) return;
        this.font.draw(image, c, cx, pad + i * lineGap);
        cx += charWidth(c);
        left--;
      }
    });
    ctx.putImageData(image, 0, 0);
    if (arrow) {
      ctx.fillStyle = '#ffffff';
      const cx = Math.round(this.textCanvas.width / 2);
      const top = boxHeight - pad - 4;
      for (let i = 0; i < 4; i++) ctx.fillRect(cx - 4 + i, top + i, 8 - i * 2, 1);
    }
    return this.textCanvas;
  }
}

import type { ChoiceView, MessageView } from '../../game/dialog.ts';
import type { UiView } from '../../game/game.ts';
import { messageLines, messageWidth, textWidth } from '../../game/text/layout.ts';
import type { BitmapFont } from '../bitmapFont.ts';
import { context2d } from '../textures.ts';
import { PixelBuffer, type Rect, type Rgb } from './pixelBuffer.ts';

export const colors = {
  window: [12, 16, 48],
  border: [244, 244, 244],
  text: [255, 255, 255],
  crime: [255, 96, 96],
  dim: [150, 150, 170],
  gold: [255, 214, 96],
} satisfies Record<string, Rgb>;

const pad = 12;
const lineGap = 24;
const messageBox = { w: messageWidth + pad * 2, h: 96 };
const margin = 8;

const sun = ['..y..y..', '...yy...', '.yyyyyy.', 'yyyyyyyy', '.yyyyyy.', '...yy...', '..y..y..', '........'];
const moon = ['...mmm..', '..mm....', '.mm.....', '.mm.....', '.mm.....', '..mm....', '...mmm..', '........'];
const eye = ['..wwww..', '.w.kk.w.', 'w.kkkk.w', '.w.kk.w.', '..wwww..'];
const cursor = ['w...', 'ww..', 'www.', 'ww..', 'w...'];

export interface UiDrawContext {
  readonly buffer: PixelBuffer;
  readonly font: BitmapFont;
  readonly blinkOn: boolean;
}

export function drawMessage(ctx: UiDrawContext, view: MessageView, y: number): void {
  const { buffer, font } = ctx;
  const x = Math.round((buffer.width - messageBox.w) / 2);
  buffer.frame(x, y, messageBox.w, messageBox.h, colors.window, colors.border);
  let left = view.shown;
  view.lines.slice(0, messageLines).forEach((line, i) => {
    const n = [...line].length;
    font.text(buffer, line, x + pad, y + pad + i * lineGap, colors.text, Math.max(0, left));
    left -= n;
  });
  if (view.more && ctx.blinkOn) {
    const cx = x + Math.round(messageBox.w / 2);
    const top = y + messageBox.h - pad - 4;
    for (let i = 0; i < 4; i++) buffer.fill(cx - 4 + i, top + i, 8 - i * 2, 1, colors.text);
  }
}

export function drawChoices(ctx: UiDrawContext, view: ChoiceView, right: number, bottom: number): void {
  const { buffer, font } = ctx;
  const rowH = 20;
  const labelW = Math.max(...view.options.map((o) => textWidth(o.label) + (o.crime ? 14 : 0)));
  const w = labelW + pad * 2 + 10;
  const h = view.options.length * rowH + pad * 2 - 4;
  const x = right - w;
  const y = bottom - h;
  buffer.frame(x, y, w, h, colors.window, colors.border);
  view.options.forEach((o, i) => {
    const ty = y + pad + i * rowH;
    if (i === view.cursor) buffer.sprite(cursor, x + pad - 2, ty + 5, { w: colors.text });
    const tw = font.text(buffer, o.label, x + pad + 8, ty, o.crime ? colors.crime : colors.text);
    if (o.crime && o.witnessed) buffer.sprite(eye, x + pad + 10 + tw, ty + 5, { w: colors.crime, k: colors.text });
  });
}

function drawClock(ctx: UiDrawContext, clock: string, night: boolean): void {
  const { buffer, font } = ctx;
  const w = 64;
  const x = buffer.width - w - margin;
  buffer.frame(x, margin, w, 26, colors.window, colors.border);
  buffer.sprite(night ? moon : sun, x + 8, margin + 9, { y: colors.gold, m: colors.gold });
  font.text(buffer, clock, x + 20, margin + 5, colors.text);
}

export function messageTop(buffer: PixelBuffer): number {
  return buffer.height - margin - messageBox.h;
}

export function drawField(ctx: UiDrawContext, view: UiView): void {
  drawClock(ctx, view.clock, view.night);
  const top = messageTop(ctx.buffer);
  if (view.message) drawMessage(ctx, view.message, top);
  if (view.choice) {
    const right = Math.round((ctx.buffer.width + messageBox.w) / 2);
    drawChoices(ctx, view.choice, right, view.message ? top - 2 : ctx.buffer.height - margin);
  }
}

export class UiRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly offscreen: HTMLCanvasElement;
  private readonly offCtx: CanvasRenderingContext2D;
  private readonly font: BitmapFont;
  private readonly baseWidth: number;
  private readonly baseHeight: number;
  private buffer = new PixelBuffer(1, 1);
  private image = new ImageData(this.buffer.data, 1, 1);
  private boxes: Rect[] = [];
  private unit = 1;
  private drawn = '';

  constructor(baseWidth: number, baseHeight: number, font: BitmapFont) {
    this.baseWidth = baseWidth;
    this.baseHeight = baseHeight;
    this.font = font;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'overlay';
    this.ctx = context2d(this.canvas);
    this.offscreen = document.createElement('canvas');
    this.offCtx = context2d(this.offscreen);
    this.resize(1, 1);
  }

  resize(cssScale: number, pixelRatio: number): void {
    const k = cssScale * pixelRatio;
    this.unit = k * 0.75 >= 1 ? Math.floor(k * 0.75) : k * 0.75;
    this.canvas.width = Math.round(this.baseWidth * k);
    this.canvas.height = Math.round(this.baseHeight * k);
    this.canvas.style.width = `${this.baseWidth * cssScale}px`;
    this.canvas.style.height = `${this.baseHeight * cssScale}px`;
    this.buffer = new PixelBuffer(Math.ceil(this.canvas.width / this.unit), Math.ceil(this.canvas.height / this.unit));
    this.offscreen.width = this.buffer.width;
    this.offscreen.height = this.buffer.height;
    this.image = new ImageData(this.buffer.data, this.buffer.width, this.buffer.height);
    this.boxes = [];
    this.drawn = '';
  }

  render(view: UiView, blinkOn: boolean): void {
    const blink = view.message?.more === true && blinkOn;
    const key = `${JSON.stringify(view)}:${blink}:${this.canvas.width}`;
    if (key === this.drawn) return;
    this.drawn = key;
    for (const r of this.boxes) this.buffer.erase(r);
    drawField({ buffer: this.buffer, font: this.font, blinkOn: blink }, view);
    const next = this.buffer.takeBoxes();
    const dirty = [...this.boxes, ...next];
    this.boxes = next;
    this.ctx.imageSmoothingEnabled = !Number.isInteger(this.unit);
    for (const r of dirty) this.present(r);
  }

  private present(r: Rect): void {
    const x = Math.max(0, r.x - 1);
    const y = Math.max(0, r.y - 1);
    const w = Math.min(this.buffer.width, r.x + r.w + 1) - x;
    const h = Math.min(this.buffer.height, r.y + r.h + 1) - y;
    if (w <= 0 || h <= 0) return;
    this.offCtx.putImageData(this.image, 0, 0, x, y, w, h);
    const u = this.unit;
    const dx = Math.floor(x * u);
    const dy = Math.floor(y * u);
    const dw = Math.ceil((x + w) * u) - dx;
    const dh = Math.ceil((y + h) * u) - dy;
    this.ctx.clearRect(dx, dy, dw, dh);
    this.ctx.drawImage(this.offscreen, x, y, w, h, x * u, y * u, w * u, h * u);
  }
}

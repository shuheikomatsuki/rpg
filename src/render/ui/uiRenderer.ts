import type { ChoiceView, MessageView } from '../../game/dialog.ts';
import type { BattleView, UiView } from '../../game/game.ts';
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

export function drawChoices(ctx: UiDrawContext, view: ChoiceView, place: (w: number, h: number) => readonly [number, number]): void {
  const { buffer, font } = ctx;
  const rowH = 20;
  const labelW = Math.max(...view.options.map((o) => textWidth(o.label) + (o.crime ? 14 : 0)));
  const w = labelW + pad * 2 + 10;
  const h = view.options.length * rowH + pad * 2 - 4;
  const [x, y] = place(w, h);
  buffer.frame(x, y, w, h, colors.window, colors.border);
  view.options.forEach((o, i) => {
    const ty = y + pad + i * rowH;
    if (i === view.cursor) buffer.sprite(cursor, x + pad - 2, ty + 5, { w: colors.text });
    const tw = font.text(buffer, o.label, x + pad + 8, ty, o.crime ? colors.crime : colors.text);
    if (o.crime && o.witnessed) buffer.sprite(eye, x + pad + 10 + tw, ty + 5, { w: colors.crime, k: colors.text });
  });
}

function drawClock(ctx: UiDrawContext, clock: string, night: boolean, wanted: number): void {
  const { buffer, font } = ctx;
  const w = 64;
  const x = buffer.width - w - margin;
  buffer.frame(x, margin, w, 26, colors.window, colors.border);
  buffer.sprite(night ? moon : sun, x + 8, margin + 9, { y: colors.gold, m: colors.gold });
  font.text(buffer, clock, x + 20, margin + 5, colors.text);
  if (wanted <= 0) return;
  buffer.frame(x, margin + 28, w, 26, colors.window, colors.crime);
  font.text(buffer, '★'.repeat(wanted), x + Math.round((w - wanted * 16) / 2), margin + 33, colors.gold);
}

const enemyArt: Readonly<Record<string, readonly string[]>> = {
  beast: [
    '................',
    '..oo......oo....',
    '..olo....olo....',
    '..obbooooobbo...',
    '..obbbbbbbbbo...',
    '.obbebbbbebbbo..',
    '.obbbbbbbbbbbo..',
    '.obbbwwwwbbbbooo',
    '..obbbbbbbbbbbbo',
    '...oobbbbbbbbbbo',
    '....obbllbbbbbo.',
    '....obbbbbbbbbo.',
    '....obooboooobo.',
    '....obo.obo.obo.',
    '....ooo.ooo.ooo.',
    '................',
  ],
  humanoid: [
    '.....oooooo.....',
    '....obbbbbbo....',
    '....obebbebo....',
    '....obbbbbbo....',
    '....obbwwbbo....',
    '.....oobboo.....',
    '...oollllllloo..',
    '..obllllllllllo.',
    '..obolllllllobo.',
    '..obolllllllobo.',
    '..ooollllllloo..',
    '....obbooobbo...',
    '....obbo.obbo...',
    '....obbo.obbo...',
    '...ooooo.ooooo..',
    '................',
  ],
  machine: [
    '.......oo.......',
    '.......oo.......',
    '......oeeo......',
    '...oooooooooo...',
    '..obbbbbbbbbbo..',
    '..obllllllllbo..',
    '..oblooeeoolbo..',
    '..oblooeeoolbo..',
    '..obllllllllbo..',
    '..obbbbbbbbbbo..',
    '...oooooooooo...',
    '.oo..o....o..oo.',
    'obbo.o....o.obbo',
    '.oo..oo..oo..oo.',
    '................',
    '................',
  ],
};

const smallArt: Readonly<Record<string, readonly string[]>> = {
  party: ['..hhhh..', '.hhhhhh.', '.hssssh.', '.skssks.', '.ssssss.', '..ssss..', '.cccccc.', '.cccccc.'],
  enemy: ['........', '.oooooo.', 'obbbbbbo', 'obebbebo', 'obbbbbbo', 'obbwwbbo', '.oooooo.', '........'],
};

function hexColor(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function shade(c: Rgb, k: number): Rgb {
  return [Math.round(c[0] * k), Math.round(c[1] * k), Math.round(c[2] * k)];
}

function enemyPalette(color: string): Record<string, Rgb> {
  const base = hexColor(color);
  return { o: [24, 18, 30], b: base, l: shade(base, 1.25), e: [255, 230, 90], w: [240, 240, 240] };
}

function drawBattle(ctx: UiDrawContext, view: BattleView, night: boolean): void {
  const { buffer, font } = ctx;
  const groundY = Math.round(buffer.height * 0.62);
  buffer.fill(0, 0, buffer.width, groundY, night ? [10, 14, 34] : [52, 92, 140]);
  buffer.fill(0, groundY, buffer.width, buffer.height - groundY, night ? [22, 34, 24] : [54, 96, 50]);
  buffer.mark({ x: 0, y: 0, w: buffer.width, h: buffer.height });

  const boxW = 104;
  view.party.forEach((m, i) => {
    const x = margin + i * (boxW + 4);
    buffer.frame(x, margin, boxW, 70, colors.window, m.acting ? colors.gold : colors.border);
    font.text(buffer, m.name, x + 10, margin + 6, colors.text);
    font.text(buffer, `HP ${m.hp}`, x + 10, margin + 26, m.hp * 4 <= m.maxHp ? colors.crime : colors.text);
    font.text(buffer, `MP ${m.mp}`, x + 10, margin + 46, colors.text);
  });

  if (view.order.length > 0) {
    const w = view.order.length * 18 + 14;
    const x = buffer.width - margin - w;
    buffer.frame(x, margin, w, 30, colors.window, colors.border);
    view.order.forEach((o, i) => {
      const ix = x + 8 + i * 18;
      const palette: Record<string, Rgb> = o.side === 'party'
        ? { h: [58, 42, 34], s: [245, 201, 160], k: [30, 30, 40], c: [214, 69, 69] }
        : enemyPalette(o.color);
      buffer.sprite(smallArt[o.side] ?? [], ix + 1, margin + 9, palette);
      if (i === 0) buffer.fill(ix, margin + 19, 10, 1, colors.gold);
    });
  }

  const alive = view.enemies.filter((e) => e.alive);
  const size = 48;
  const gap = 16;
  const total = alive.length * size + Math.max(0, alive.length - 1) * gap;
  const top = Math.round(groundY - size - 4);
  alive.forEach((e, i) => {
    const x = Math.round((buffer.width - total) / 2) + i * (size + gap);
    const lift = e.acting && ctx.blinkOn ? -2 : 0;
    buffer.scaledSprite(enemyArt[e.look] ?? [], x, top + lift, 3, enemyPalette(e.color));
  });
}

function drawEnemyGroups(ctx: UiDrawContext, groups: BattleView['groups'], x: number, y: number, w: number, h: number): void {
  const { buffer, font } = ctx;
  const rowH = 20;
  const rows = Math.floor((h - pad * 2 + 4) / rowH);
  if (groups.length === 0 || w < 80 || rows < 1) return;
  buffer.frame(x, y, w, h, colors.window, colors.border);
  groups.slice(0, rows).forEach((g, i) => {
    const ty = y + pad + i * rowH;
    font.text(buffer, g.name, x + pad, ty, colors.text);
    const count = String(g.count);
    font.text(buffer, count, x + w - pad - textWidth(count), ty, colors.text);
  });
}

export function messageTop(buffer: PixelBuffer): number {
  return buffer.height - margin - messageBox.h;
}

export function drawField(ctx: UiDrawContext, view: UiView): void {
  if (view.battle) drawBattle(ctx, view.battle, view.night);
  else drawClock(ctx, view.clock, view.night, view.wanted);
  const top = messageTop(ctx.buffer);
  if (view.message) drawMessage(ctx, view.message, top);
  if (view.choice?.place === 'battle') {
    const left = Math.round((ctx.buffer.width - messageBox.w) / 2);
    let box = { x: 0, y: 0, w: 0, h: 0 };
    drawChoices(ctx, view.choice, (w, h) => {
      box = { x: left, y: view.message ? top - h - 2 : ctx.buffer.height - margin - h, w, h };
      return [box.x, box.y];
    });
    if (view.battle && !view.message) drawEnemyGroups(ctx, view.battle.groups, box.x + box.w + 2, box.y, left + messageBox.w - (box.x + box.w + 2), box.h);
  } else if (view.choice?.place === 'menu') {
    drawChoices(ctx, view.choice, () => [margin, margin]);
  } else if (view.choice) {
    const right = Math.round((ctx.buffer.width + messageBox.w) / 2);
    const bottom = view.message ? top - 2 : ctx.buffer.height - margin;
    drawChoices(ctx, view.choice, (w, h) => [right - w, bottom - h]);
  }
}

export class UiRenderer {
  readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly font: BitmapFont;
  private readonly baseWidth: number;
  private readonly baseHeight: number;
  private buffer = new PixelBuffer(1, 1);
  private image = new ImageData(this.buffer.data, 1, 1);
  private boxes: Rect[] = [];
  private drawn = '';

  constructor(baseWidth: number, baseHeight: number, font: BitmapFont) {
    this.baseWidth = baseWidth;
    this.baseHeight = baseHeight;
    this.font = font;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'overlay';
    this.ctx = context2d(this.canvas, { willReadFrequently: true });
    this.resize(1, 1);
  }

  resize(cssScale: number, pixelRatio: number): void {
    const k = cssScale * pixelRatio;
    const unit = k * 0.75 >= 1 ? Math.floor(k * 0.75) : k * 0.75;
    this.buffer = new PixelBuffer(Math.ceil(Math.round(this.baseWidth * k) / unit), Math.ceil(Math.round(this.baseHeight * k) / unit));
    this.canvas.width = this.buffer.width;
    this.canvas.height = this.buffer.height;
    this.canvas.style.width = `${(this.buffer.width * unit) / pixelRatio}px`;
    this.canvas.style.height = `${(this.buffer.height * unit) / pixelRatio}px`;
    this.canvas.style.imageRendering = Number.isInteger(unit) ? 'pixelated' : 'auto';
    this.image = new ImageData(this.buffer.data, this.buffer.width, this.buffer.height);
    this.boxes = [];
    this.drawn = '';
  }

  render(view: UiView, blinkOn: boolean): void {
    const blink = (view.message?.more === true || view.battle?.enemies.some((e) => e.acting) === true) && blinkOn;
    const key = `${JSON.stringify(view)}:${blink}:${this.canvas.width}`;
    if (key === this.drawn) return;
    this.drawn = key;
    for (const r of this.boxes) this.buffer.erase(r);
    drawField({ buffer: this.buffer, font: this.font, blinkOn: blink }, view);
    const next = this.buffer.takeBoxes();
    for (const r of [...this.boxes, ...next]) this.ctx.putImageData(this.image, 0, 0, r.x, r.y, r.w, r.h);
    this.boxes = next;
  }
}

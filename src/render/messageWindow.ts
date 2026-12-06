import * as THREE from 'three';
import type { MessageView } from '../game/game.ts';
import { messageLines } from '../game/text/layout.ts';
import { context2d, pixelTexture } from './textures.ts';

export const fontFamily = 'PixelMplus12';
export const font = `12px ${fontFamily}`;

const box = { x: 8, y: 168, w: 304, h: 64 };
const textX = 16;
const textY = 176;
const lineHeight = 16;
const alphaThreshold = 128;

export class MessageWindow {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.OrthographicCamera;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly textCanvas: HTMLCanvasElement;
  private readonly textCtx: CanvasRenderingContext2D;
  private readonly texture: THREE.CanvasTexture;
  private drawn = '';

  constructor(width: number, height: number) {
    this.camera = new THREE.OrthographicCamera(0, width, height, 0, -1, 1);
    this.canvas = document.createElement('canvas');
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = context2d(this.canvas);
    this.textCanvas = document.createElement('canvas');
    this.textCanvas.width = box.w;
    this.textCanvas.height = box.h;
    this.textCtx = context2d(this.textCanvas);
    this.texture = pixelTexture(this.canvas);
    const material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    plane.position.set(width / 2, height / 2, 0);
    this.scene.add(plane);
  }

  update(view: MessageView, blinkOn: boolean): void {
    const more = view.complete && view.page + 1 < view.pages;
    const key = `${view.id}:${view.page}:${view.shown}:${more && blinkOn}`;
    if (key === this.drawn) return;
    this.drawn = key;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.fillStyle = '#0c1030';
    ctx.fillRect(box.x, box.y, box.w, box.h);
    ctx.fillStyle = '#f4f4f4';
    ctx.fillRect(box.x + 2, box.y + 2, box.w - 4, 1);
    ctx.fillRect(box.x + 2, box.y + box.h - 3, box.w - 4, 1);
    ctx.fillRect(box.x + 2, box.y + 2, 1, box.h - 4);
    ctx.fillRect(box.x + box.w - 3, box.y + 2, 1, box.h - 4);
    ctx.drawImage(this.renderText(view), box.x, box.y);
    if (more && blinkOn) {
      const cx = box.x + box.w / 2;
      const cy = box.y + box.h - 8;
      for (let i = 0; i < 4; i++) ctx.fillRect(cx - 3 + i, cy + i, 7 - i * 2, 1);
    }
    this.texture.needsUpdate = true;
  }

  private renderText(view: MessageView): HTMLCanvasElement {
    const ctx = this.textCtx;
    ctx.clearRect(0, 0, box.w, box.h);
    ctx.font = font;
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffffff';
    let left = view.shown;
    view.lines.slice(0, messageLines).forEach((line, i) => {
      const chars = [...line];
      const part = chars.slice(0, Math.max(0, left)).join('');
      left -= chars.length;
      if (part) ctx.fillText(part, textX - box.x, textY - box.y + i * lineHeight);
    });
    const image = ctx.getImageData(0, 0, box.w, box.h);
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

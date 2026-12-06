import { newGameState } from '../content/start.ts';
import { createWorld } from '../content/world.ts';
import { Game } from './game/game.ts';
import type { SaveStore } from './game/storage.ts';
import { Keyboard } from './input/keyboard.ts';
import { GameLoop } from './loop.ts';
import glyphsUrl from '../assets/fonts/glyphs.json?url';
import { BitmapFont } from './render/bitmapFont.ts';
import { createTextures } from './render/textures.ts';
import { screenHeight, screenWidth, WorldRenderer } from './render/worldRenderer.ts';

const root = document.getElementById('app');
if (!root) throw new Error('#app がない');

const glyphsResponse = await fetch(glyphsUrl);
if (!glyphsResponse.ok) throw new Error(`文字の画像を読み込めない: ${glyphsResponse.status}`);
const font = BitmapFont.parse(await glyphsResponse.json());

const saveKey = 'rpg.save';
const store: SaveStore = {
  read: () => {
    try {
      return localStorage.getItem(saveKey);
    } catch {
      return null;
    }
  },
  write: (json) => {
    localStorage.setItem(saveKey, json);
  },
};

const game = new Game(createWorld(), newGameState, store);
game.offerContinue();
const world = new WorldRenderer(root, createTextures(), font);
const keyboard = new Keyboard(window);
const loop = new GameLoop(game, { input: () => keyboard.frame(), render: () => world.render(game) });

const fit = () => {
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / screenWidth, window.innerHeight / screenHeight)));
  world.resize(scale, window.devicePixelRatio);
};
fit();
window.addEventListener('resize', fit);

if (import.meta.env.MODE !== 'production') {
  const debug = await import('./debug/index.ts');
  debug.installDebug({ loop, world });
}

loop.start();

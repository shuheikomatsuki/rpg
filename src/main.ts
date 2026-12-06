import { newGameState } from '../content/start.ts';
import { createWorld } from '../content/world.ts';
import { Game } from './game/game.ts';
import { Keyboard } from './input/keyboard.ts';
import { GameLoop } from './loop.ts';
import fontUrl from '../assets/fonts/PixelMplus12-Regular.ttf?url';
import { fontFamily } from './render/messageWindow.ts';
import { createTextures } from './render/textures.ts';
import { screenHeight, screenWidth, WorldRenderer } from './render/worldRenderer.ts';

const root = document.getElementById('app');
if (!root) throw new Error('#app がない');

const face = new FontFace(fontFamily, `url(${fontUrl})`);
document.fonts.add(await face.load());

const game = new Game(createWorld(), newGameState);
const world = new WorldRenderer(root, createTextures());
const keyboard = new Keyboard(window);
const loop = new GameLoop(game, { input: () => keyboard.frame(), render: () => world.render(game) });

const fit = () => {
  const scale = Math.max(1, Math.floor(Math.min(window.innerWidth / screenWidth, window.innerHeight / screenHeight)));
  world.renderer.domElement.style.width = `${screenWidth * scale}px`;
  world.renderer.domElement.style.height = `${screenHeight * scale}px`;
};
fit();
window.addEventListener('resize', fit);

if (import.meta.env.MODE !== 'production') {
  const debug = await import('./debug/index.ts');
  debug.installDebug({ loop, world });
}

loop.start();

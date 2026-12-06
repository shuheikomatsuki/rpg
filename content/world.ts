import { World } from '../src/game/world.ts';
import { encounters, enemies, police } from './enemies.ts';
import { shops } from './shops.ts';
import { items } from './items.ts';
import { mapDesigns } from './maps/index.ts';
import { messages } from './messages.ts';
import { members } from './party.ts';
import { prefabs } from './prefabs.ts';

export function createWorld(): World {
  return new World({ designs: mapDesigns, prefabs, messages, items, members, enemies, encounters, shops, police });
}

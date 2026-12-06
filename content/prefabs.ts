import type { BuildingPrefab } from '../src/game/map/design.ts';

export const prefabs: Readonly<Record<string, BuildingPrefab>> = {
  'house.small': { size: [5, 4], stories: 1, wall: 'plaster', roof: 'red', doorOffset: 2 },
  'house.brick': { size: [6, 4], stories: 1, wall: 'brick', roof: 'red', doorOffset: 2 },
  'shop.large': { size: [8, 6], stories: 2, wall: 'brick', roof: 'green', doorOffset: 3 },
};

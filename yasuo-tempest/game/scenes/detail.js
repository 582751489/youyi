import { createBattleScene } from '../battle-scene.js';
import { loadGrowthArt } from '../detail/hero-art.js';
export const prepareScene = loadGrowthArt;
export function createScene() { return createBattleScene(true); }

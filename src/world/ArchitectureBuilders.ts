/** Public builder API. Implementations grouped by world responsibility. */
export { buildHighspireKeep } from './CastleBuilder';
export { buildVillageBuilding, buildVillageFarm } from './VillageBuilder';
export type { InteractiveDoorHandle } from './VillageBuilder';
export {
  buildOverlookArchway,
  buildOldArchBridge,
  buildMossgateRuins,
  buildSunkenWatch,
  buildHollowdeepCavern,
} from './LandmarkBuilders';

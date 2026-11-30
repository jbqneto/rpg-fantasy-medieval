import type { CombatHudSnapshot } from '../combat/CombatSystem';
import type { DialogueChoiceKind } from '../config/dialogues';
import type { LightingPresetId, QualityPresetId } from '../config/constants';
import type { InteractableDefinition, RegionDefinition } from '../config/worldData';
import type { GameState } from '../core/GameStateMachine';
import type { QuestStateSnapshot } from '../systems/QuestSystem';

export interface CompassLandmarkMarker {
  id: string;
  name: string;
  icon: RegionDefinition['icon'];
  relativeAngle: number;
  distance: number;
}

/** Open NPC conversation: current line plus the choices still available. */
export interface DialogueView {
  npcId: string;
  speaker: string;
  line: string;
  choices: { label: string; kind: DialogueChoiceKind }[];
}

/** Shared, read-only API boundary between game engine and React HUD. */
export interface HudSnapshot {
  gameState: GameState;
  combat: CombatHudSnapshot;
  loadingProgress: number;
  loadingLabel: string;
  tavernDoorOpen: boolean;
  currentRegionName: string;
  currentRegionSubtitle: string;
  bannerRegion: RegionDefinition | null;
  focusedInteractable: InteractableDefinition | null;
  activeLore: InteractableDefinition | null;
  dialogue: DialogueView | null;
  cameraYaw: number;
  landmarks: CompassLandmarkMarker[];
  pointerLocked: boolean;
  audioMuted: boolean;
  quality: QualityPresetId;
  lighting: LightingPresetId;
  sensitivity: number;
  collisionFlash: number;
  webglLost: boolean;
  saveNotice?: string | null;
  quest?: QuestStateSnapshot | null;
}

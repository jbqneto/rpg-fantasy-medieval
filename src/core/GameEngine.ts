import * as THREE from 'three';
import { AssetManager } from '../assets/AssetManager';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { DODGE_DURATION_SEC, STARTER_WEAPONS } from '../combat/CombatContracts';
import { CombatSystem } from '../combat/CombatSystem';
import { fitModelToBounds } from '../assets/ModelPlacement';
import { CombatVisuals } from '../rendering/CombatVisuals';
import {
  CAMERA_CONFIG,
  INTERACTION_CONFIG,
  LightingPresetId,
  QUALITY_PRESETS,
  QualityPresetId,
} from '../config/constants';
import { InteractableDefinition, REGIONS, RegionDefinition } from '../config/worldData';
import { clampSensitivity, hasSavedQualityPreference, loadGamePreferences, saveGamePreference } from '../config/gamePreferences';
import { DESKTOP_DISPLAY_STRATEGY, type DisplayStrategy } from '../ui/displayStrategy';
import type { CompassLandmarkMarker, HudSnapshot } from '../ui/HudTypes';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PlayerController } from '../player/PlayerController';
import { RangerModel } from '../player/RangerModel';
import { LightingSystem } from '../rendering/LightingSystem';
import { MaterialLibrary } from '../rendering/MaterialLibrary';
import { AudioSystem } from '../systems/AudioSystem';
import { InteractionSystem } from '../systems/InteractionSystem';
import { CANONICAL_QUEST_ID, QuestSystem } from '../systems/QuestSystem';
import { clearSave, loadFromStorage, saveToStorage } from '../systems/SaveSystem';
import { DialogueChoice, DialogueChoiceKind, NPC_DIALOGUES, QUEST_TURN_IN_DIALOGUES } from '../config/dialogues';
import { NpcSystem } from '../world/NpcSystem';
import { WorldBuilder } from '../world/WorldBuilder';
import { CollisionSystem } from './CollisionSystem';
import { GameplayExtensionRegistry, WorldEventBus } from './EventBus';
import { FixedStepAccumulator } from './GameLoop';
import { GameStateMachine } from './GameStateMachine';
import { InputManager } from './InputManager';

/** Emitted for every dialogue choice; P4 quest state subscribes via onDialogueChoice(). */
export interface DialogueChoiceEvent {
  npcId: string;
  choiceId: string;
  kind: DialogueChoiceKind;
  questId?: string;
}

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToggleHud?: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  readonly events = new WorldEventBus();
  readonly extensions = new GameplayExtensionRegistry();
  readonly stateMachine = new GameStateMachine('loading');

  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private collisions: CollisionSystem;
  private physics: PhysicsWorld;
  private assets: AssetManager;
  private loop = new FixedStepAccumulator();
  private materials: MaterialLibrary;
  private lighting: LightingSystem;
  private world: WorldBuilder;
  private combat: CombatSystem;
  private combatVisuals: CombatVisuals;
  private npcs: NpcSystem;
  private lastCombat: ReturnType<CombatSystem['getSnapshot']>;
  private rangerModel: RangerModel;
  private player: PlayerController;
  private thirdPersonCamera: ThirdPersonCamera;
  private interactions: InteractionSystem;
  private audio: AudioSystem;
  private input: InputManager;
  private quest = new QuestSystem();

  private qualityId: QualityPresetId;
  private manuallySelectedQuality: boolean;
  private displayStrategy: DisplayStrategy;
  private orientationBlocked = false;
  private lightingId: LightingPresetId;
  private activeLore: InteractableDefinition | null = null;
  private activeDialogue: { npc: InteractableDefinition; line: string; choices: DialogueChoice[] } | null = null;
  private readonly dialogueListeners = new Set<(event: DialogueChoiceEvent) => void>();
  private bannerRegion: RegionDefinition | null = null;
  private bannerTimeoutId: number | null = null;
  private saveNotice: string | null = null;
  private saveNoticeTimeoutId: number | null = null;
  private webglLost = false;
  private loadingProgress = 0.15;
  private loadingLabel = 'Initializing physics and valley terrain...';
  private disposed = false;

  private running = false;
  private frameId = 0;
  private lastTimestamp = 0;
  private elapsed = 0;
  private hudSyncTimer = 0;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    callbacks: GameEngineCallbacks,
    strategy: DisplayStrategy = DESKTOP_DISPLAY_STRATEGY,
  ) {
    this.displayStrategy = strategy;
    this.manuallySelectedQuality = hasSavedQualityPreference();
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();

    const preferences = loadGamePreferences(strategy.defaultQuality);
    this.qualityId = preferences.quality;
    this.lightingId = preferences.lighting;
    const initialSensitivity = preferences.sensitivity;

    // 1. Renderer setup with modern color pipeline & software WebGL guard
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'grab';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    // 2. Core Three.js Scene, PhysicsWorld, AssetManager & World
    this.scene = new THREE.Scene();
    this.collisions = new CollisionSystem();
    this.physics = new PhysicsWorld();
    this.assets = new AssetManager();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.materials = new MaterialLibrary(maxAniso, this.isSoftwareGl);
    this.lighting = new LightingSystem(this.scene, this.renderer, this.lightingId, this.isSoftwareGl);
    this.world = new WorldBuilder(this.scene, this.materials, this.collisions);
    this.combat = new CombatSystem(this.collisions, this.events);
    this.combatVisuals = new CombatVisuals(this.scene, this.combat.getEnemyPresentations());
    this.lastCombat = this.combat.getSnapshot();

    // 3. Playable Hooded Ranger & Third-Person Camera
    this.rangerModel = new RangerModel(this.materials);
    this.scene.add(this.rangerModel.group);
    this.rangerModel.attachEffectsToScene(this.scene);

    this.player = new PlayerController(this.rangerModel, this.collisions);
    this.thirdPersonCamera = new ThirdPersonCamera(width / height);
    this.interactions = new InteractionSystem(this.scene);
    this.npcs = new NpcSystem(this.scene, this.collisions);
    this.interactions.addInteractables(this.npcs.interactables);
    this.audio = new AudioSystem();

    // 4. Input Manager (Pointer Lock + Click-Drag Fallback)
    this.input = new InputManager(this.renderer.domElement, {
      onInteract: () => this.handleInteractPress(),
      onAttack: () => this.tryAttack(),
      onDodge: () => this.tryDodge(),
      onToggleHud: () => {
        if (this.stateMachine.isPlaying()) {
          this.callbacks.onToggleHud?.();
        }
      },
      onToggleAudio: () => {
        this.audio.toggleMute();
        this.pushHudSnapshot();
      },
      onEscape: () => this.handleEscapePress(),
      onPointerLockChange: (locked) => {
        this.renderer.domElement.style.cursor = locked ? 'none' : 'grab';
        this.pushHudSnapshot();
      },
      onUserGesture: () => {
        this.audio.unlock();
      },
    });
    this.input.setSensitivity(initialSensitivity);
    this.input.setMovementBlocked(true); // Unlocked as soon as async init completes

    // 5. Event Subscriptions (Region discovery banners, Quest progression & Save hooks)
    // Combat feedback rides the event bus so it stays per enemy (packs, focus switches).
    this.events.on('enemyDamaged', ({ enemyId, x, y, z }) => {
      this.combatVisuals.enemyHit(enemyId, x, y, z);
      this.audio.playCombatSfx('hit');
    });
    this.events.on('enemyKilled', ({ enemyId, archetypeId }) => {
      this.audio.playCombatSfx('death');
      if (this.quest.recordEnemyKilled(enemyId, archetypeId)) {
        const snap = this.quest.getSnapshot();
        if (snap.phase === 'ready_to_turn_in') {
          this.showSaveNotice('Objectives complete! Return to Oakhaven');
        }
        this.saveGame(true);
        this.pushHudSnapshot();
      }
    });
    this.events.on('lootCollected', ({ lootId, itemId, kind }) => {
      this.audio.playInspectChime();
      const isRelic = kind === 'quest' || itemId === 'mossgate_shard' || itemId === 'relic_iron' || itemId === 'briar_pelt';
      if (this.quest.recordLootCollected(lootId, isRelic)) {
        const snap = this.quest.getSnapshot();
        if (snap.phase === 'ready_to_turn_in') {
          this.showSaveNotice('Mossgate Relic recovered! Return to Oakhaven');
        }
        this.saveGame(true);
      }
      this.pushHudSnapshot();
    });
    this.events.on('regionEntered', ({ region }) => {
      this.showRegionBanner(region);
      if (this.quest.recordRegionEntered(region.id)) {
        this.saveGame(true);
        this.pushHudSnapshot();
      }
    });

    this.onDialogueChoice((ev) => {
      if (ev.kind === 'accept') {
        if (this.quest.canTurnIn() && this.quest.completeQuest(ev.npcId)) {
          this.combat.restoreFullVitals();
          this.audio.playInspectChime();
          this.showSaveNotice('Quest Completed! Vitality Restored & Progress Saved');
          this.saveGame(true);
          this.pushHudSnapshot();
          return;
        }
        if (this.quest.acceptQuest(ev.questId ?? CANONICAL_QUEST_ID, ev.npcId)) {
          this.showSaveNotice('Quest Accepted: Shadows Over Mossgate');
          this.saveGame(true);
          this.pushHudSnapshot();
        }
      }
    });

    this.extensions.initialize({
      events: this.events,
      getPlayerPosition: () => ({
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
      }),
      getCurrentRegionId: () => this.interactions.currentRegion?.id ?? null,
    });

    // Apply initial quality preset & restore local save if present (P4-04)
    this.applyQualityPreset(this.qualityId);
    this.loadGame(true);

    // Initial camera & atmosphere frame before pre-compile
    this.thirdPersonCamera.update(
      0.016,
      this.player.position,
      false,
      this.input,
      this.collisions,
    );
    this.lighting.update(0.016, 0, this.player.position, this.renderer);

    // Pre-warm shaders on hardware GPUs (skipped on software WebGL)
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.thirdPersonCamera.camera);
    }

    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('qa')) {
      (window as unknown as Record<string, unknown>).__ELDERMERE_QA__ = {
        getStats: () => ({
          render: { ...this.renderer.info.render },
          memory: { ...this.renderer.info.memory },
          quality: this.qualityId,
          lighting: this.lightingId,
          isSoftwareGl: this.isSoftwareGl,
          playerPos: {
            x: Number(this.player.position.x.toFixed(2)),
            y: Number(this.player.position.y.toFixed(2)),
            z: Number(this.player.position.z.toFixed(2)),
          },
          region: this.interactions.currentRegion?.id ?? null,
        }),
        setPose: (x: number, z: number, yaw?: number) => {
          const ground = this.collisions.getGroundInfo(x, z, this.player.position.y + 5);
          this.player.position.set(x, ground.height, z);
          this.rangerModel.group.position.copy(this.player.position);
          this.physics.syncPlayerPosition(x, ground.height, z);
          if (typeof yaw === 'number') {
            this.thirdPersonCamera.yaw = yaw;
            this.player.facingYaw = yaw;
            this.rangerModel.group.rotation.y = yaw;
          }
          this.thirdPersonCamera.camera.position.set(0, 0, 0);
        },
        interact: () => this.handleInteractPress(),
        chooseDialogue: (index: number) => this.chooseDialogue(index),
        saveGame: () => this.saveGame(false),
        loadGame: () => this.loadGame(false),
        newGame: () => this.resetNewGame(),
        getQuestState: () => this.quest.getSnapshot(),
      };
    }

    // Bind WebGL context loss & responsive resizing
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored, false);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    window.addEventListener('resize', this.handleResize);

    // Start async Rapier 3D & AssetManager initialization
    void this.initializeAsync();

    // Push initial HUD snapshot & start loop
    this.pushHudSnapshot();
    this.running = true;
    this.lastTimestamp = performance.now();
    this.tick();
  }

  private async initializeAsync(): Promise<void> {
    this.loadingProgress = 0.35;
    this.loadingLabel = 'Starting Rapier 3D physics world...';
    this.pushHudSnapshot();

    const [physicsReady] = await Promise.all([
      this.physics.init(),
      this.assets.preloadInstalled((prog) => {
        if (this.disposed) return;
        const frac = prog.total > 0 ? prog.loaded / prog.total : 1;
        this.loadingProgress = 0.4 + frac * 0.5;
        this.loadingLabel = `Loading ${prog.currentLabel}...`;
        this.pushHudSnapshot();
      }),
    ]);

    if (this.disposed) return;

    if (physicsReady) {
      this.collisions.attachPhysicsWorld(this.physics);
      this.physics.createPlayerCapsule(
        this.player.position.x,
        this.player.position.y,
        this.player.position.z,
      );
    }

    // Upgrade village cottage visuals when a licensed GLB house pack is installed.
    this.world.installExternalBuildingAssets(this.assets);
    this.world.props.installExternalTrees(this.assets);
    this.world.decorations.install(this.assets);
    this.world.applyQuality(QUALITY_PRESETS[this.qualityId]);
    this.combatVisuals.installEnemyModel(this.assets);
    this.npcs.installModels(this.assets);

    // Upgrade hero character automatically if user installed a KayKit/glTF hero pack
    const externalHero = this.assets.instantiateModel('adventurer_hero');
    if (externalHero) {
      // Play only clips embedded in the exact character GLB; mixing KayKit and
      // Quaternius rigs without retargeting can corrupt bone transforms.
      const clips = externalHero.animations;
      // Avoid replacing the procedural animated ranger with an inert T-pose.
      if (clips.some((clip) => /idle/i.test(clip.name)) &&
          clips.some((clip) => /walk|run/i.test(clip.name)) &&
          fitModelToBounds(externalHero.root, { targetHeight: 1.8 })) {
        this.rangerModel.attachExternalModel(externalHero.root, clips);
        const sword = this.assets.instantiateModel('quaternius_sword');
        if (sword) this.rangerModel.attachWeapon(sword.root);
      } else {
        console.warn('[Assets] Hero GLB has no idle/locomotion clips; retaining playable ranger.');
      }
    }
    this.combatVisuals.setHeroRoot(this.rangerModel.group);

    this.loadingProgress = 1;
    this.loadingLabel = 'Ready';
    this.stateMachine.transition('playing');
    this.input.setMovementBlocked(this.orientationBlocked);
    this.loop.reset();
    this.pushHudSnapshot();
  }

  /** Updates device defaults while preserving explicit player quality settings. */
  setDisplayStrategy(strategy: DisplayStrategy): void {
    if (this.displayStrategy.id === strategy.id) return;
    this.displayStrategy = strategy;
    if (!this.manuallySelectedQuality) {
      this.qualityId = strategy.defaultQuality;
      this.applyQualityPreset(this.qualityId);
    }
    this.pushHudSnapshot();
  }

  /** Suppress portrait mobile simulation without affecting the manual pause state. */
  setOrientationBlocked(blocked: boolean): void {
    if (this.orientationBlocked === blocked) return;
    this.orientationBlocked = blocked;
    this.input.setMovementBlocked(blocked || !this.stateMachine.isPlaying());
    if (blocked) this.input.exitPointerLock();
    this.loop.reset();
    this.pushHudSnapshot();
  }

  setQuality(presetId: QualityPresetId): void {
    this.manuallySelectedQuality = true;
    this.qualityId = presetId;
    saveGamePreference('quality', presetId);
    this.applyQualityPreset(presetId);
    this.pushHudSnapshot();
  }

  private applyQualityPreset(presetId: QualityPresetId): void {
    const preset = QUALITY_PRESETS[presetId];
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, preset.pixelRatioCap);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && preset.shadowsEnabled;
    this.renderer.shadowMap.needsUpdate = true;
    this.lighting.applyQuality(preset, this.isSoftwareGl);
    this.world.applyQuality(preset);
  }

  setLighting(presetId: LightingPresetId): void {
    this.lightingId = presetId;
    saveGamePreference('lighting', presetId);
    this.lighting.setPreset(presetId);
    this.pushHudSnapshot();
  }

  setSensitivity(value: number): void {
    const safeValue = clampSensitivity(value);
    this.input.setSensitivity(safeValue);
    saveGamePreference('sensitivity', safeValue);
    this.pushHudSnapshot();
  }

  toggleAudio(): void {
    this.audio.toggleMute();
    this.pushHudSnapshot();
  }

  pauseGame(): void {
    if (!this.stateMachine.canTransition('paused')) return;
    this.stateMachine.transition('paused');
    this.input.setMovementBlocked(true);
    this.input.exitPointerLock();
    this.loop.reset();
    this.pushHudSnapshot();
  }

  resumeGame(): void {
    if (!this.stateMachine.isPaused()) return;
    this.stateMachine.transition('playing');
    this.input.setMovementBlocked(this.orientationBlocked);
    this.loop.reset();
    this.pushHudSnapshot();
  }

  /** Subscribe to dialogue choices (e.g. quest acceptance). Returns an unsubscribe. */
  onDialogueChoice(listener: (event: DialogueChoiceEvent) => void): () => void {
    this.dialogueListeners.add(listener);
    return () => this.dialogueListeners.delete(listener);
  }

  /** Pick a choice of the open dialogue by index (keyboard 1-3 / mouse). */
  chooseDialogue(index: number): void {
    const dialogue = this.activeDialogue;
    const choice = dialogue?.choices[index];
    if (!dialogue || !choice) return;
    const event: DialogueChoiceEvent = {
      npcId: dialogue.npc.id, choiceId: choice.id, kind: choice.kind, questId: choice.questId,
    };
    for (const listener of this.dialogueListeners) listener(event);
    if (choice.kind === 'farewell' || !choice.reply) {
      this.closeLore();
      return;
    }
    dialogue.line = choice.reply;
    dialogue.choices = dialogue.choices.filter((c) => c !== choice);
    this.pushHudSnapshot();
  }

  closeLore(): void {
    if (!this.activeLore && !this.activeDialogue) return;
    this.activeLore = null;
    this.activeDialogue = null;
    if (this.stateMachine.isInspecting()) {
      this.stateMachine.transition('playing');
    }
    this.input.setMovementBlocked(this.orientationBlocked);
    this.pushHudSnapshot();
  }

  triggerInspect(): void {
    this.handleInteractPress();
  }

  setVirtualMove(x: number, z: number): void {
    this.input.setVirtualMove(x, z);
  }

  setVirtualSprint(active: boolean): void {
    this.input.setVirtualSprint(active);
  }

  triggerVirtualJump(): void {
    this.input.triggerVirtualJump();
  }

  triggerVirtualAttack(): void {
    this.audio.unlock();
    this.tryAttack();
  }

  triggerVirtualDodge(): void {
    this.audio.unlock();
    this.tryDodge();
  }

  setVirtualBlock(active: boolean): void {
    this.input.setVirtualBlock(active);
  }

  private tryAttack(): void {
    if (this.orientationBlocked || !this.stateMachine.isPlaying()) return;
    if (!this.combat.attack(this.player.position, this.player.facingYaw)) return;
    // Player action clip is driven by authoritative combat state in tick().
    this.combatVisuals.showSwordSlash(this.player.position, this.player.facingYaw);
    this.pushHudSnapshot();
  }

  private tryDodge(): void {
    if (this.orientationBlocked || !this.stateMachine.isPlaying() || !this.combat.dodge()) return;
    this.player.beginDodge(this.thirdPersonCamera.yaw, this.input);
    this.pushHudSnapshot();
  }

  private handleEscapePress(): void {
    if (this.stateMachine.isInspecting() || this.activeLore || this.activeDialogue) {
      this.closeLore();
      return;
    }
    if (this.stateMachine.isPlaying()) {
      this.pauseGame();
    } else if (this.stateMachine.isPaused()) {
      this.resumeGame();
    }
  }

  private handleInteractPress(): void {
    if (this.orientationBlocked || this.stateMachine.getState() === 'loading' || this.stateMachine.isPaused()) {
      return;
    }
    if (this.activeLore || this.activeDialogue) {
      this.closeLore();
      return;
    }
    // Loot beats interactables: a drop at your feet is what E means after a fight.
    if (this.stateMachine.isPlaying() && this.combat.collectLoot(this.player.position)) return;
    const focused = this.interactions.focused;
    if (!focused) return;

    if (focused.action === 'toggle_door') {
      this.world.toggleTavernDoor();
      this.audio.playInspectChime();
      this.events.emit('interactableActivated', { interactable: focused });
      this.pushHudSnapshot();
      return;
    }

    const dialogue = focused.category === 'NPC' ? NPC_DIALOGUES[focused.id] : undefined;
    if (dialogue) {
      this.activeDialogue = this.buildNpcDialogueState(focused, dialogue);
    } else {
      if (focused.id === 'mossgate_monolith') {
        if (this.quest.recordLootCollected('mossgate_monolith', true)) {
          this.showSaveNotice('Mossgate Relic Inscription Recovered');
          this.saveGame(true);
        }
      }
      this.activeLore = focused;
    }
    this.stateMachine.transition('inspecting');
    this.input.setMovementBlocked(true);
    this.input.exitPointerLock();
    this.audio.playInspectChime();
    this.events.emit('interactableActivated', { interactable: focused });
    this.pushHudSnapshot();
  }

  private buildNpcDialogueState(
    npc: InteractableDefinition,
    baseDialogue: { greeting: string; choices: DialogueChoice[] },
  ): { npc: InteractableDefinition; line: string; choices: DialogueChoice[] } {
    const qSnap = this.quest.getSnapshot();
    const turnIn = QUEST_TURN_IN_DIALOGUES[npc.id];
    const askChoices = baseDialogue.choices.filter((c) => c.kind !== 'accept');

    if (turnIn && qSnap.phase === 'ready_to_turn_in' && this.quest.canTurnIn()) {
      return {
        npc,
        line: turnIn.greetingReady,
        choices: [
          {
            id: `${npc.id}_turn_in_quest`,
            kind: 'accept',
            label: turnIn.turnInChoiceLabel,
            questId: CANONICAL_QUEST_ID,
            reply: turnIn.turnInReply,
          },
          ...askChoices,
        ],
      };
    }

    if (turnIn && qSnap.phase === 'completed') {
      return {
        npc,
        line: turnIn.greetingCompleted,
        choices: [...askChoices],
      };
    }

    if (turnIn && (qSnap.phase === 'accepted' || qSnap.phase === 'in_forest')) {
      return {
        npc,
        line: turnIn.inProgressReminder,
        choices: [...askChoices],
      };
    }

    return {
      npc,
      line: baseDialogue.greeting,
      choices: [...baseDialogue.choices],
    };
  }

  private showSaveNotice(message: string): void {
    this.saveNotice = message;
    if (this.saveNoticeTimeoutId !== null) {
      window.clearTimeout(this.saveNoticeTimeoutId);
    }
    this.saveNoticeTimeoutId = window.setTimeout(() => {
      this.saveNotice = null;
      this.pushHudSnapshot();
    }, 3200);
    this.pushHudSnapshot();
  }

  saveGame(silent = false): boolean {
    const combatSnap = this.combat.getSnapshot();
    const ok = saveToStorage({
      version: 1,
      savedAt: new Date().toISOString(),
      player: {
        x: this.player.position.x,
        y: this.player.position.y,
        z: this.player.position.z,
        yaw: this.player.facingYaw,
        health: combatSnap.health,
        stamina: combatSnap.stamina,
      },
      quest: this.quest.toSaveData(),
      preferences: {
        quality: this.qualityId,
        lighting: this.lightingId,
        sensitivity: this.input.getSensitivity(),
        muted: this.audio.isMuted(),
      },
    });
    if (!silent) {
      this.showSaveNotice(ok ? 'Progress Saved' : 'Unable to save in current browser mode');
    }
    return ok;
  }

  loadGame(isBoot = false): boolean {
    const saved = loadFromStorage();
    if (!saved) {
      if (!isBoot) {
        this.showSaveNotice('No saved game found');
      }
      return false;
    }

    const ground = this.collisions.getGroundInfo(saved.player.x, saved.player.z, saved.player.y + 1.5);
    const safeY = Math.max(ground.height, saved.player.y);
    this.player.position.set(saved.player.x, safeY, saved.player.z);
    this.player.velocity.set(0, 0, 0);
    this.player.facingYaw = saved.player.yaw;
    this.player.surfaceType = ground.surface;
    this.player.grounded = true;
    this.rangerModel.group.position.copy(this.player.position);
    this.rangerModel.group.rotation.y = saved.player.yaw;
    this.physics.syncPlayerPosition(saved.player.x, safeY, saved.player.z);

    this.thirdPersonCamera.yaw = saved.player.yaw;
    this.thirdPersonCamera.camera.position.set(0, 0, 0);

    this.combat.setVitals(saved.player.health, saved.player.stamina);
    this.combat.restoreCollectedLoot(saved.quest.collectedLootIds);
    this.quest.restoreFromSave(saved.quest);

    if (saved.preferences) {
      this.qualityId = saved.preferences.quality;
      this.applyQualityPreset(this.qualityId);
      this.lightingId = saved.preferences.lighting;
      this.lighting.setPreset(this.lightingId);
      this.input.setSensitivity(saved.preferences.sensitivity);
      if (saved.preferences.muted !== this.audio.isMuted()) {
        this.audio.toggleMute();
      }
    }

    if (!isBoot) {
      this.showSaveNotice('Saved Progress Loaded');
    }
    this.pushHudSnapshot();
    return true;
  }

  resetNewGame(): void {
    clearSave();
    this.quest.restoreFromSave(null);
    this.combat.resetAfterDefeat();
    this.combat.restoreCollectedLoot([]);
    this.player.respawn(this.collisions);
    this.physics.syncPlayerPosition(
      this.player.position.x,
      this.player.position.y,
      this.player.position.z,
    );
    this.thirdPersonCamera.yaw = this.player.facingYaw;
    this.thirdPersonCamera.camera.position.set(0, 0, 0);
    if (this.stateMachine.isPaused()) {
      this.resumeGame();
    }
    this.showSaveNotice('New Journey Started');
    this.pushHudSnapshot();
  }

  private showRegionBanner(region: RegionDefinition): void {
    this.bannerRegion = region;
    if (this.bannerTimeoutId !== null) {
      window.clearTimeout(this.bannerTimeoutId);
    }
    this.bannerTimeoutId = window.setTimeout(() => {
      this.bannerRegion = null;
      this.pushHudSnapshot();
    }, INTERACTION_CONFIG.REGION_BANNER_DURATION_MS);
    this.pushHudSnapshot();
  }

  private handleResize = (): void => {
    if (!this.container) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.thirdPersonCamera.resize(width / height);
    this.renderer.setSize(width, height);
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.webglLost = true;
    this.pushHudSnapshot();
  };

  private onContextRestored = (): void => {
    this.webglLost = false;
    this.applyQualityPreset(this.qualityId);
    this.pushHudSnapshot();
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (!this.running) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (!this.running) return;

    const now = performance.now();
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
    this.lastTimestamp = now;

    const isPlaying = this.stateMachine.isPlaying() && !this.orientationBlocked;
    const isPaused = this.stateMachine.isPaused() || this.orientationBlocked;

    if (!this.webglLost) {
      this.loop.advance(rawDt, !isPlaying, {
        onFixedUpdate: (fixedDt) => {
          this.player.fixedUpdate(
            fixedDt,
            this.thirdPersonCamera.yaw,
            this.input,
            this.collisions,
            this.physics,
            this.events,
            this.audio,
          );
          // Single authoritative Rapier step per 60 Hz simulation tick.
          // Movement is first resolved by the controller and analytical decks.
          this.combat.fixedUpdate(
            fixedDt,
            this.player.position,
            this.input.isBlocking(),
            this.player.facingYaw,
          );
          if (this.combat.needsRespawn()) {
            this.player.respawn(this.collisions);
            this.combat.resetAfterDefeat();
            this.quest.onPlayerDefeatedAndRespawned();
            this.saveGame(true);
          }
          this.physics.syncPlayerPosition(
            this.player.position.x,
            this.player.position.y,
            this.player.position.z,
          );
          this.physics.step();
        },
        onRenderUpdate: (dt) => {
          if (!isPaused) {
            this.elapsed += dt;
            this.player.updateVisuals(dt);
            // Drive one-shot hero clips from the authoritative combat state.
            const combat = this.combat.getSnapshot();
            this.rangerModel.setCombatAction(
              combat.health <= 0 ? 'death'
                : combat.playerAction === 'attacking' ? 'attack'
                  : combat.playerAction === 'dodging' ? 'dodge' : null,
              combat.playerAction === 'attacking' ? STARTER_WEAPONS.iron_arming_sword.swingDurationSec
                : combat.playerAction === 'dodging' ? DODGE_DURATION_SEC : undefined,
            );
            this.emitCombatFeedback(combat);
            this.combatVisuals.update(dt, this.combat.getEnemyPresentations(), this.combat.getLootPresentations());
            this.materials.update(this.elapsed, this.lighting.getLanternBoost());
            this.world.update(
              dt,
              this.elapsed,
              this.lighting.getLanternBoost(),
              this.lighting.getWispBoost(),
            );
          }

          if (isPlaying) {
            this.thirdPersonCamera.update(
              dt,
              this.player.position,
              this.player.isSprinting,
              this.input,
              this.collisions,
            );
            this.interactions.update(dt, this.elapsed, this.player.position, this.events);
            this.npcs.update(dt, this.player.position);
            this.audio.update(dt, this.elapsed, this.player.position);
            this.extensions.update(dt);
          }

          // Lighting always updates so live preset changes inside Pause Menu render immediately
          this.lighting.update(dt, this.elapsed, this.player.position, this.renderer);
          if (!this.orientationBlocked) {
            this.renderer.render(this.scene, this.thirdPersonCamera.camera);
          }
        },
      });
    }

    // Throttled HUD snapshot push
    this.hudSyncTimer += rawDt;
    if (this.hudSyncTimer >= INTERACTION_CONFIG.HUD_SYNC_INTERVAL) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }

    // Schedule next frame (GPU rAF vs Software WebGL fence-synced pacing)
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  /** Turn combat snapshot changes into one-shot sfx/vfx (rules stay in CombatSystem). */
  private emitCombatFeedback(next: ReturnType<CombatSystem['getSnapshot']>): void {
    const prev = this.lastCombat;
    this.lastCombat = next;
    if (next.health < prev.health) {
      const blocked = prev.playerAction === 'blocking' || next.playerAction === 'guardBroken';
      this.combatVisuals.heroHit(this.player.position, blocked);
      this.audio.playCombatSfx(next.health <= 0 ? 'death' : blocked ? 'block' : 'hurt');
    }
    if (next.playerAction === 'dodging' && prev.playerAction !== 'dodging') this.audio.playCombatSfx('dodge');
  }

  private pushHudSnapshot(): void {
    // Compute relative compass bearings for every major region landmark
    // Camera forward vector is (-sin(yaw), -cos(yaw))
    const fwdX = -Math.sin(this.thirdPersonCamera.yaw);
    const fwdZ = -Math.cos(this.thirdPersonCamera.yaw);
    const rightX = Math.cos(this.thirdPersonCamera.yaw);
    const rightZ = -Math.sin(this.thirdPersonCamera.yaw);

    const landmarks: CompassLandmarkMarker[] = REGIONS.map((reg) => {
      const dx = reg.x - this.player.position.x;
      const dz = reg.z - this.player.position.z;
      const distance = Math.round(Math.hypot(dx, dz));
      const fwdDot = dx * fwdX + dz * fwdZ;
      const rightDot = dx * rightX + dz * rightZ;
      const relativeAngle = Math.atan2(rightDot, fwdDot); // 0 = dead ahead, +pi/2 = right
      return {
        id: reg.id,
        name: reg.name,
        icon: reg.icon,
        relativeAngle,
        distance,
      };
    });

    this.callbacks.onHudUpdate({
      gameState: this.stateMachine.getState(),
      combat: this.combat.getSnapshot(),
      loadingProgress: this.loadingProgress,
      loadingLabel: this.loadingLabel,
      tavernDoorOpen: this.world.isTavernDoorOpen(),
      currentRegionName: this.interactions.currentRegion?.name ?? 'Eldermere Valley',
      currentRegionSubtitle:
        this.interactions.currentRegion?.subtitle ?? 'Highland trails and sunlit meadows',
      bannerRegion: this.bannerRegion,
      focusedInteractable: this.interactions.focused,
      activeLore: this.activeLore,
      dialogue: this.activeDialogue && {
        npcId: this.activeDialogue.npc.id,
        speaker: this.activeDialogue.npc.title,
        line: this.activeDialogue.line,
        choices: this.activeDialogue.choices.map(({ label, kind }) => ({ label, kind })),
      },
      cameraYaw: this.thirdPersonCamera.yaw,
      landmarks,
      pointerLocked: this.input.isPointerLocked(),
      audioMuted: this.audio.isMuted(),
      quality: this.qualityId,
      lighting: this.lightingId,
      sensitivity: this.input.getSensitivity(),
      collisionFlash: this.player.collisionPulse,
      webglLost: this.webglLost,
      saveNotice: this.saveNotice,
      quest: this.quest.getSnapshot(),
    });
  }

  dispose(): void {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.bannerTimeoutId !== null) {
      window.clearTimeout(this.bannerTimeoutId);
    }
    if (this.saveNoticeTimeoutId !== null) {
      window.clearTimeout(this.saveNoticeTimeoutId);
    }

    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.stateMachine.clear();
    this.extensions.dispose();
    this.events.clear();
    this.input.dispose();
    this.audio.dispose();
    this.interactions.dispose();
    this.rangerModel.dispose();
    this.combatVisuals.dispose();
    this.npcs.dispose();
    this.world.dispose();
    this.lighting.dispose();
    this.materials.dispose();
    this.collisions.clear();
    this.physics.dispose();
    this.assets.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { CAMERA_CONFIG, LightingPresetId, QualityPresetId } from './config/constants';
import { GameEngine } from './core/GameEngine';
import { loadGamePreferences } from './config/gamePreferences';
import type { HudSnapshot } from './ui/HudTypes';
import { HudOverlay } from './ui/HudOverlay';
import { useDisplayStrategy } from './ui/useDisplayStrategy';
import { MobileLandscapeGate } from './ui/MobileLandscapeGate';

const INITIAL_HUD: HudSnapshot = {
  gameState: 'loading',
  combat: {
    health: 272, maxHealth: 272, stamina: 232, maxStamina: 232,
    enemyHealth: 90, enemyMaxHealth: 90, enemyAlive: true,
    enemyDistance: Infinity, enemyEngaged: false, blocking: false,
    respawnNotice: false,
  },
  loadingProgress: 0.15,
  loadingLabel: 'Initializing physics and valley terrain...',
  tavernDoorOpen: false,
  currentRegionName: 'Oakhaven Approach',
  currentRegionSubtitle: 'Sunlit cobble path overlooking Mirror Tarn and Highspire Keep',
  bannerRegion: null,
  focusedInteractable: null,
  activeLore: null,
  dialogue: null,
  cameraYaw: 0,
  landmarks: [],
  pointerLocked: false,
  audioMuted: false,
  quality: 'medium',
  lighting: 'golden',
  sensitivity: CAMERA_CONFIG.DEFAULT_SENSITIVITY,
  collisionFlash: 0,
  webglLost: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const { strategy, landscapeRequired } = useDisplayStrategy();
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    quality: loadGamePreferences(strategy.defaultQuality).quality,
  }));
  const [dockCollapsed, setDockCollapsed] = useState(false);

  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const engine = new GameEngine(mountEl, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onToggleHud: () => setDockCollapsed((prev) => !prev),
    }, strategy);
    engineRef.current = engine;
    engine.setOrientationBlocked(landscapeRequired);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Do not recreate the WebGL engine on orientation/viewport changes.
  useEffect(() => {
    engineRef.current?.setDisplayStrategy(strategy);
  }, [strategy]);

  useEffect(() => {
    engineRef.current?.setOrientationBlocked(landscapeRequired);
  }, [landscapeRequired]);

  const handleSelectLighting = useCallback((id: LightingPresetId) => {
    engineRef.current?.setLighting(id);
  }, []);

  const handleSelectQuality = useCallback((id: QualityPresetId) => {
    engineRef.current?.setQuality(id);
  }, []);

  const handleChangeSensitivity = useCallback((val: number) => {
    engineRef.current?.setSensitivity(val);
  }, []);

  const handleToggleAudio = useCallback(() => {
    engineRef.current?.toggleAudio();
  }, []);

  const handleInspect = useCallback(() => {
    engineRef.current?.triggerInspect();
  }, []);

  const handleCloseLore = useCallback(() => {
    engineRef.current?.closeLore();
  }, []);

  const handleDialogueChoice = useCallback((index: number) => {
    engineRef.current?.chooseDialogue(index);
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseGame();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleSaveGame = useCallback(() => {
    engineRef.current?.saveGame(false);
  }, []);

  const handleNewGame = useCallback(() => {
    engineRef.current?.resetNewGame();
  }, []);

  const handleVirtualMove = useCallback((x: number, z: number) => {
    engineRef.current?.setVirtualMove(x, z);
  }, []);

  const handleVirtualSprint = useCallback((active: boolean) => {
    engineRef.current?.setVirtualSprint(active);
  }, []);

  const handleVirtualJump = useCallback(() => {
    engineRef.current?.triggerVirtualJump();
  }, []);

  const handleVirtualAttack = useCallback(() => {
    engineRef.current?.triggerVirtualAttack();
  }, []);

  const handleVirtualDodge = useCallback(() => {
    engineRef.current?.triggerVirtualDodge();
  }, []);

  const handleVirtualBlock = useCallback((active: boolean) => {
    engineRef.current?.setVirtualBlock(active);
  }, []);

  const handleToggleDock = useCallback(() => {
    setDockCollapsed((prev) => !prev);
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#0e1116] touch-none select-none">
      {/* Dedicated isolated WebGL canvas container (mounted once, zero React re-init) */}
      <div
        ref={canvasMountRef}
        className="w-full h-full touch-none"
        aria-label="Vale of Eldermere 3D World Viewport"
      />

      {/* Semantic HUD Overlay + Automatic Mobile Touch Controls */}
      {!landscapeRequired && <HudOverlay
        hud={hud}
        strategy={strategy}
        dockCollapsed={dockCollapsed}
        onToggleDock={handleToggleDock}
        onSelectLighting={handleSelectLighting}
        onSelectQuality={handleSelectQuality}
        onChangeSensitivity={handleChangeSensitivity}
        onToggleAudio={handleToggleAudio}
        onInspect={handleInspect}
        onCloseLore={handleCloseLore}
        onDialogueChoice={handleDialogueChoice}
        onPause={handlePause}
        onResume={handleResume}
        onSaveGame={handleSaveGame}
        onNewGame={handleNewGame}
        onVirtualMove={handleVirtualMove}
        onVirtualSprint={handleVirtualSprint}
        onVirtualJump={handleVirtualJump}
        onVirtualAttack={handleVirtualAttack}
        onVirtualDodge={handleVirtualDodge}
        onVirtualBlock={handleVirtualBlock}
      />}
      {landscapeRequired && <MobileLandscapeGate />}
    </main>
  );
}

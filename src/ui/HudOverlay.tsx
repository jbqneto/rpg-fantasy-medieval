import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  CAMERA_CONFIG,
  LIGHTING_PRESETS,
  LightingPresetId,
  QUALITY_PRESETS,
  QualityPresetId,
  WORLD_CONFIG,
} from '../config/constants';
import type { DialogueView, HudSnapshot } from './HudTypes';
import { CombatHud } from './CombatHud';
import { CompassBar } from './CompassBar';
import { MobileControls } from './MobileControls';
import type { DisplayStrategy } from './displayStrategy';

interface HudOverlayProps {
  hud: HudSnapshot;
  strategy: DisplayStrategy;
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onSelectLighting: (id: LightingPresetId) => void;
  onSelectQuality: (id: QualityPresetId) => void;
  onChangeSensitivity: (val: number) => void;
  onToggleAudio: () => void;
  onInspect: () => void;
  onCloseLore: () => void;
  onDialogueChoice: (index: number) => void;
  onPause: () => void;
  onResume: () => void;
  onSaveGame?: () => void;
  onNewGame?: () => void;
  onVirtualMove: (x: number, z: number) => void;
  onVirtualSprint: (active: boolean) => void;
  onVirtualJump: () => void;
  onVirtualAttack: () => void;
  onVirtualDodge: () => void;
  onVirtualBlock: (active: boolean) => void;
}

const LIGHTING_ORDER: LightingPresetId[] = ['golden', 'mist', 'dusk'];
const QUALITY_ORDER: QualityPresetId[] = ['low', 'medium', 'high'];

export function HudOverlay({
  hud,
  strategy,
  dockCollapsed,
  onToggleDock,
  onSelectLighting,
  onSelectQuality,
  onChangeSensitivity,
  onToggleAudio,
  onInspect,
  onCloseLore,
  onDialogueChoice,
  onPause,
  onResume,
  onSaveGame,
  onNewGame,
  onVirtualMove,
  onVirtualSprint,
  onVirtualJump,
  onVirtualAttack,
  onVirtualDodge,
  onVirtualBlock,
}: HudOverlayProps) {
  const [showControls, setShowControls] = useState(false);
  const isMobile = strategy.id === 'mobile';
  const inModal = hud.gameState !== 'playing' || !!hud.activeLore || !!hud.dialogue;

  // Back to gameplay: drop focus from the HUD button that opened/closed a modal so
  // Enter/Space can't re-trigger it and the keyboard goes back to the game.
  useEffect(() => {
    if (!inModal && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
  }, [inModal]);

  const interactPromptText = hud.focusedInteractable
    ? hud.focusedInteractable.action === 'toggle_door'
      ? hud.tavernDoorOpen
        ? 'Close Tavern Door'
        : 'Open Tavern Door'
      : hud.focusedInteractable.category === 'NPC'
        ? `Talk to ${hud.focusedInteractable.label}`
        : `Inspect ${hud.focusedInteractable.label}`
    : '';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between">
      {/* Subtle visual collision feedback border glow when brushing solid barriers */}
      <div
        className="pointer-events-none fixed inset-0 transition-opacity duration-150"
        style={{
          opacity: hud.collisionFlash * 0.45,
          boxShadow: 'inset 0 0 42px rgba(216, 163, 74, 0.48)',
        }}
      />

      <CombatHud combat={hud.combat} density={strategy.hudDensity} />

      {/* TOP BAR ZONE: Quiet Realm Mark (Left) + Compass (Center) + Mobile Menu (Right) */}
      <div
        className="flex items-start justify-between px-4 sm:px-5 pt-3.5 sm:pt-4 gap-3"
        style={{
          paddingTop: 'max(0.875rem, env(safe-area-inset-top))',
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <div className={isMobile ? "pointer-events-none min-w-0 max-w-[53vw]" : "pointer-events-none min-w-0"}>
          <h1
            className={isMobile ? "font-display text-xs font-semibold tracking-wide truncate" : "font-display text-sm sm:text-lg font-semibold tracking-wide whitespace-nowrap"}
            style={{
              color: 'var(--hud-text)',
              textShadow: '0 2px 10px rgba(0,0,0,0.75)',
            }}
          >
            {WORLD_CONFIG.NAME}
          </h1>
          <div
            className={isMobile ? "mt-0.5 flex min-w-0 items-center text-[10px]" : "mt-0.5 flex items-center gap-2 text-[11px] sm:text-xs whitespace-nowrap"}
            style={{
              color: 'var(--hud-muted)',
              textShadow: '0 1px 6px rgba(0,0,0,0.85)',
            }}
          >
            <span className="truncate" style={{ color: '#e6dcc9' }}>{hud.currentRegionName}</span>
            {!isMobile && (
              <>
                <span aria-hidden="true">·</span>
                <span>{hud.pointerLocked ? 'Mouse Look (Esc to pause)' : 'Click or Drag to Orbit'}</span>
              </>
            )}
          </div>
          {isMobile && hud.quest && (
            <p className="mt-0.5 max-w-full truncate text-[10px] text-amber-200/90" title={hud.quest.objectiveText}>
              {hud.quest.objectiveText}
            </p>
          )}
        </div>

        {strategy.showCompass && (
          <div className="hidden md:block">
            <CompassBar cameraYaw={hud.cameraYaw} landmarks={hud.landmarks} />
          </div>
        )}

        {/* On mobile, place compact Audio + Pause buttons in top-right so bottom stays clear for thumbs */}
        {isMobile ? (
          <div className="pointer-events-auto flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleAudio}
              className="flex h-9 w-9 items-center justify-center rounded-md border transition-colors active:scale-95 cursor-pointer"
              style={{
                backgroundColor: 'var(--hud-surface)',
                borderColor: 'var(--hud-border)',
                color: hud.audioMuted ? 'var(--hud-muted)' : 'var(--hud-text)',
              }}
              aria-label={hud.audioMuted ? 'Unmute audio' : 'Mute audio'}
            >
              {hud.audioMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              className="flex h-9 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors active:scale-95 cursor-pointer"
              style={{
                backgroundColor: 'var(--hud-surface)',
                borderColor: 'var(--hud-border)',
                color: 'var(--hud-text)',
              }}
              aria-label="Open menu and options"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Menu</span>
            </button>
          </div>
        ) : (
          <div className="hidden md:flex flex-col items-end gap-1.5 w-[240px] shrink-0">
            {hud.quest && (
              <div
                className="rounded-md border px-3 py-2 text-right backdrop-blur-sm"
                style={{
                  backgroundColor: 'var(--hud-surface)',
                  borderColor:
                    hud.quest.phase === 'ready_to_turn_in'
                      ? 'rgba(216, 163, 74, 0.7)'
                      : 'var(--hud-border)',
                }}
              >
                <div
                  className="text-[10px] uppercase tracking-widest font-semibold"
                  style={{ color: 'var(--hud-accent)' }}
                >
                  {hud.quest.title}
                </div>
                <div className="mt-0.5 text-xs leading-snug" style={{ color: 'var(--hud-text)' }}>
                  {hud.quest.objectiveText}
                </div>
              </div>
            )}
            {hud.saveNotice && (
              <div
                className="rounded-md border px-2.5 py-1 text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--hud-surface-strong)',
                  borderColor: 'rgba(216, 163, 74, 0.45)',
                  color: 'var(--hud-accent)',
                }}
              >
                {hud.saveNotice}
              </div>
            )}
          </div>
        )}
      </div>

      {/* UPPER-CENTER REGION DISCOVERY BANNER */}
      {/* Drops below the enemy HP bar (top-28) while a fight is on so it never covers it. */}
      <div
        className={`pointer-events-none fixed left-1/2 -translate-x-1/2 text-center px-4 ${
          hud.combat.enemyAlive && hud.combat.enemyEngaged
            ? (isMobile ? 'top-56' : 'top-44')
            : (isMobile ? 'top-40' : 'top-20')
        }`}
      >
        <div
          className="transition-all duration-300"
          style={{
            opacity: hud.bannerRegion && hud.gameState === 'playing' ? 1 : 0,
            transform: hud.bannerRegion ? 'translateY(0)' : 'translateY(-8px)',
          }}
        >
          {hud.bannerRegion && hud.gameState === 'playing' && (
            <div
              className="px-7 py-3 rounded-md border"
              style={{
                backgroundColor: 'rgba(14, 16, 21, 0.78)',
                borderColor: 'var(--hud-border)',
              }}
            >
              <div
                className="font-display text-xl sm:text-2xl font-semibold tracking-wider whitespace-nowrap"
                style={{ color: 'var(--hud-text)' }}
              >
                {hud.bannerRegion.name}
              </div>
              <div className="mt-1 text-xs" style={{ color: 'var(--hud-muted)' }}>
                {hud.bannerRegion.subtitle}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* INITIAL LOADING OVERLAY (disappears automatically once Rapier + AssetManager finish) */}
      {hud.gameState === 'loading' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-6 bg-[#0e1116]/88">
          <div
            className="w-full max-w-md rounded-lg border p-6 text-center"
            style={{
              backgroundColor: 'var(--hud-surface-strong)',
              borderColor: 'rgba(216, 163, 74, 0.35)',
            }}
          >
            <h2
              className="font-display text-xl font-semibold tracking-wide"
              style={{ color: 'var(--hud-text)' }}
            >
              {WORLD_CONFIG.NAME}
            </h2>
            <p className="mt-2 text-xs" style={{ color: 'var(--hud-muted)' }}>
              {hud.loadingLabel}
            </p>
            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${Math.round(Math.min(1, Math.max(0.08, hud.loadingProgress)) * 100)}%`,
                  backgroundColor: 'var(--hud-accent)',
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* PAUSE MENU MODAL (Esc) */}
      {hud.gameState === 'paused' && (
        <div className="pointer-events-auto fixed inset-0 z-25 flex items-center justify-center p-4 bg-black/55">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pause-menu-title"
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-lg border p-5 sm:p-6 shadow-2xl"
            style={{
              backgroundColor: 'var(--hud-surface-strong)',
              borderColor: 'rgba(216, 163, 74, 0.4)',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="pause-menu-title"
                  className="font-display text-xl font-semibold tracking-wide"
                  style={{ color: 'var(--hud-text)' }}
                >
                  Journey Paused
                </h2>
                <p className="mt-1 text-xs" style={{ color: 'var(--hud-muted)' }}>
                  {hud.currentRegionName} — {hud.currentRegionSubtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={onResume}
                className="p-1.5 rounded-md border transition-colors hover:bg-white/10 cursor-pointer"
                style={{ borderColor: 'var(--hud-border)', color: 'var(--hud-muted)' }}
                aria-label="Resume exploration"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="my-4 h-px w-full bg-white/10" />

            <div className="space-y-4 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span style={{ color: 'var(--hud-muted)' }}>Lighting</span>
                <div className="flex items-center gap-0.5 p-0.5 rounded bg-black/40">
                  {LIGHTING_ORDER.map((id) => {
                    const active = hud.lighting === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectLighting(id)}
                        aria-pressed={active}
                        className="px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'var(--hud-accent)' : 'transparent',
                          color: active ? '#15171c' : 'var(--hud-text)',
                        }}
                      >
                        {LIGHTING_PRESETS[id].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span style={{ color: 'var(--hud-muted)' }}>Quality</span>
                <div className="flex items-center gap-0.5 p-0.5 rounded bg-black/40">
                  {QUALITY_ORDER.map((id) => {
                    const active = hud.quality === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onSelectQuality(id)}
                        aria-pressed={active}
                        className="px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'rgba(244, 239, 230, 0.16)' : 'transparent',
                          color: active ? 'var(--hud-accent)' : 'var(--hud-muted)',
                        }}
                      >
                        {QUALITY_PRESETS[id].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span style={{ color: 'var(--hud-muted)' }}>Look Sensitivity</span>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={CAMERA_CONFIG.MIN_SENSITIVITY}
                    max={CAMERA_CONFIG.MAX_SENSITIVITY}
                    step={0.05}
                    value={hud.sensitivity}
                    onChange={(e) => onChangeSensitivity(parseFloat(e.target.value))}
                    className="eld-slider w-28"
                    aria-label="Mouse sensitivity"
                  />
                  <span className="font-mono-tabular w-8 text-right" style={{ color: 'var(--hud-text)' }}>
                    {hud.sensitivity.toFixed(1)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span style={{ color: 'var(--hud-muted)' }}>Ambient Audio</span>
                <button
                  type="button"
                  onClick={onToggleAudio}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border transition-colors hover:bg-white/10 cursor-pointer"
                  style={{
                    borderColor: 'var(--hud-border)',
                    color: hud.audioMuted ? 'var(--hud-muted)' : 'var(--hud-text)',
                  }}
                >
                  {hud.audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{hud.audioMuted ? 'Muted' : 'Enabled'}</span>
                </button>
              </div>
            </div>

            <div className="my-4 h-px w-full bg-white/10" />

            {isMobile ? (
              <div className="rounded border border-white/10 bg-black/20 px-3 py-2 text-xs leading-relaxed"
                style={{ color: 'var(--hud-muted)' }}>
                Use o joystick para andar, Correr para acelerar e Pular para saltar.
                Toque em Atacar ou Esquivar; segure Defender para bloquear.
                Arraste no cenário para girar a câmera.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-x-5 gap-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Move / Sprint</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>WASD / Shift</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Jump</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>Space</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Attack / Block</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>F / R</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Dodge</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>Q</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Interact / Door</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>E</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Camera / Zoom</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>Mouse / Wheel</span>
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {onSaveGame && (
                  <button
                    type="button"
                    onClick={onSaveGame}
                    className="px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--hud-surface)',
                      borderColor: 'var(--hud-border)',
                      color: 'var(--hud-text)',
                    }}
                  >
                    Save Game
                  </button>
                )}
                {onNewGame && (
                  <button
                    type="button"
                    onClick={onNewGame}
                    className="px-3 py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--hud-surface)',
                      borderColor: 'var(--hud-border)',
                      color: 'var(--hud-muted)',
                    }}
                  >
                    New Game
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={onResume}
                autoFocus
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--hud-accent)',
                  color: '#15171c',
                }}
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isMobile ? "Voltar ao jogo" : "Resume Exploring"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LORE INSPECTION MODAL CARD */}
      {hud.activeLore && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center p-4 bg-black/45">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="lore-modal-title"
            className="w-full max-w-lg rounded-lg border p-6 shadow-2xl"
            style={{
              backgroundColor: 'var(--hud-surface-strong)',
              borderColor: 'rgba(216, 163, 74, 0.42)',
            }}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--hud-accent)' }}>
                  <span>{hud.activeLore.category}</span>
                  <span aria-hidden="true">·</span>
                  <span style={{ color: 'var(--hud-muted)' }}>{hud.activeLore.regionName}</span>
                </div>
                <h2
                  id="lore-modal-title"
                  className="font-display mt-1.5 text-xl font-semibold leading-snug"
                  style={{ color: 'var(--hud-text)', textWrap: 'balance' }}
                >
                  {hud.activeLore.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseLore}
                className="p-1.5 rounded-md border transition-colors hover:bg-white/10 cursor-pointer"
                style={{ borderColor: 'var(--hud-border)', color: 'var(--hud-muted)' }}
                aria-label="Close inspection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              className="my-4 h-px w-full"
              style={{ backgroundColor: 'rgba(218, 197, 158, 0.16)' }}
            />

            <p className="text-sm leading-relaxed" style={{ color: '#e6dfd1' }}>
              {hud.activeLore.description}
            </p>

            <div className="mt-6 flex items-center justify-between">
              <span className="text-xs" style={{ color: 'var(--hud-muted)' }}>
                Press E or Esc to resume exploring
              </span>
              <button
                type="button"
                onClick={onCloseLore}
                autoFocus
                className="px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--hud-accent)',
                  color: '#15171c',
                }}
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}

      {hud.dialogue && (
        <DialoguePanel dialogue={hud.dialogue} onChoose={onDialogueChoice} onClose={onCloseLore} />
      )}

      {/* WEBGL CONTEXT LOST RECOVERY FALLBACK */}
      {hud.webglLost && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center p-6 bg-[#0e1116]/95">
          <div
            className="max-w-md rounded-lg border p-6 text-center"
            style={{
              backgroundColor: 'var(--hud-surface-strong)',
              borderColor: 'var(--hud-border)',
            }}
          >
            <h2 className="font-display text-lg font-semibold" style={{ color: 'var(--hud-text)' }}>
              Graphics Context Paused
            </h2>
            <p className="mt-2 text-sm" style={{ color: 'var(--hud-muted)' }}>
              The browser temporarily paused the 3D WebGL viewport. It will restore automatically once graphics resources are available.
            </p>
          </div>
        </div>
      )}

      {/* MOBILE TOUCH CONTROLS (shown automatically when mobile display is detected) */}
      {strategy.showTouchControls && hud.gameState === 'playing' && !hud.activeLore && !hud.dialogue && (
        <MobileControls
          focusedInteractable={hud.focusedInteractable}
          tavernDoorOpen={hud.tavernDoorOpen}
          onMove={onVirtualMove}
          onSprintChange={onVirtualSprint}
          onJump={onVirtualJump}
          onAttack={onVirtualAttack}
          onDodge={onVirtualDodge}
          onBlockChange={onVirtualBlock}
          onInteract={onInspect}
        />
      )}

      {/* DESKTOP BOTTOM ZONE: Contextual [E] Prompt + Controls Popover + Unified Collapsible Control Dock */}
      {strategy.showDesktopDock && (
        <div className="flex flex-col items-center pb-4 px-4 gap-2.5">
          {/* Proximity [E] Interaction Prompt */}
          {hud.focusedInteractable && hud.gameState === 'playing' && !hud.activeLore && (
            <button
              type="button"
              onClick={onInspect}
              className="pointer-events-auto flex items-center gap-3 px-4 py-2 rounded-md border transition-transform duration-150 hover:scale-[1.02] cursor-pointer"
              style={{
                backgroundColor: 'var(--hud-surface-strong)',
                borderColor: 'rgba(216, 163, 74, 0.55)',
              }}
            >
              <span
                className="font-mono-tabular inline-flex items-center justify-center w-6 h-6 text-xs font-semibold rounded"
                style={{
                  backgroundColor: 'var(--hud-accent)',
                  color: '#14161b',
                }}
              >
                E
              </span>
              <span className="text-sm font-medium whitespace-nowrap" style={{ color: 'var(--hud-text)' }}>
                {interactPromptText}
              </span>
            </button>
          )}

          {/* Controls Reference Drawer (above dock when open) */}
          {showControls && !dockCollapsed && hud.gameState === 'playing' && (
            <div
              className="pointer-events-auto w-full max-w-xl rounded-md border px-5 py-3.5 text-xs"
              style={{
                backgroundColor: 'var(--hud-surface-strong)',
                borderColor: 'var(--hud-border)',
              }}
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="font-semibold" style={{ color: 'var(--hud-text)' }}>
                  Exploration Controls
                </span>
                <button
                  type="button"
                  onClick={() => setShowControls(false)}
                  className="text-xs hover:underline cursor-pointer"
                  style={{ color: 'var(--hud-muted)' }}
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-5 gap-y-1.5">
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Move</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>W A S D</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Sprint</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>Shift</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Jump</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>Space</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Camera Look</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>Click / Drag</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Interact / Door</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>E</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span style={{ color: 'var(--hud-muted)' }}>Pause / HUD</span>
                  <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>Esc / H</span>
                </div>
              </div>
            </div>
          )}

          {/* Collapsible Toggle Handle + Unified Bottom Control Dock */}
          <div className="pointer-events-auto flex flex-col items-center max-w-[96vw]">
            <button
              type="button"
              onClick={onToggleDock}
              className="flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium rounded-t-md border border-b-0 transition-colors hover:bg-white/10 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--hud-surface)',
                borderColor: 'var(--hud-border)',
                color: 'var(--hud-muted)',
              }}
              aria-expanded={!dockCollapsed}
            >
              {dockCollapsed ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Show Controls (H)</span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Hide Controls (H)</span>
                </>
              )}
            </button>

            {!dockCollapsed && (
              <div
                className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-2.5 rounded-md border"
                style={{
                  backgroundColor: 'var(--hud-surface)',
                  borderColor: 'var(--hud-border)',
                }}
              >
                {/* Lighting Presets */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] whitespace-nowrap" style={{ color: 'var(--hud-muted)' }}>
                    Light
                  </span>
                  <div className="flex items-center gap-0.5 p-0.5 rounded bg-black/35">
                    {LIGHTING_ORDER.map((id) => {
                      const active = hud.lighting === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectLighting(id)}
                          aria-pressed={active}
                          className="px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          style={{
                            backgroundColor: active ? 'var(--hud-accent)' : 'transparent',
                            color: active ? '#15171c' : 'var(--hud-text)',
                          }}
                        >
                          {LIGHTING_PRESETS[id].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="hidden sm:block h-4 w-px bg-white/10" />

                {/* Quality Presets */}
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] whitespace-nowrap" style={{ color: 'var(--hud-muted)' }}>
                    Quality
                  </span>
                  <div className="flex items-center gap-0.5 p-0.5 rounded bg-black/35">
                    {QUALITY_ORDER.map((id) => {
                      const active = hud.quality === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectQuality(id)}
                          aria-pressed={active}
                          className="px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0"
                          style={{
                            backgroundColor: active ? 'rgba(244, 239, 230, 0.16)' : 'transparent',
                            color: active ? 'var(--hud-accent)' : 'var(--hud-muted)',
                          }}
                        >
                          {QUALITY_PRESETS[id].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="hidden sm:block h-4 w-px bg-white/10" />

                {/* Mouse Sensitivity Slider */}
                <label className="flex items-center gap-2 text-[11px] whitespace-nowrap">
                  <span style={{ color: 'var(--hud-muted)' }}>Look</span>
                  <input
                    type="range"
                    min={CAMERA_CONFIG.MIN_SENSITIVITY}
                    max={CAMERA_CONFIG.MAX_SENSITIVITY}
                    step={0.05}
                    value={hud.sensitivity}
                    onChange={(e) => onChangeSensitivity(parseFloat(e.target.value))}
                    className="eld-slider w-20"
                    aria-label="Mouse sensitivity"
                  />
                  <span className="font-mono-tabular w-7 text-right" style={{ color: 'var(--hud-text)' }}>
                    {hud.sensitivity.toFixed(1)}
                  </span>
                </label>

                <div className="hidden sm:block h-4 w-px bg-white/10" />

                {/* Audio, Controls Help & Pause Buttons */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleAudio}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
                    style={{
                      borderColor: 'var(--hud-border)',
                      color: hud.audioMuted ? 'var(--hud-muted)' : 'var(--hud-text)',
                    }}
                    aria-label={hud.audioMuted ? 'Unmute ambient audio' : 'Mute ambient audio'}
                  >
                    {hud.audioMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    <span>{hud.audioMuted ? 'Muted' : 'Audio'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowControls((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
                    style={{
                      borderColor: showControls ? 'var(--hud-accent)' : 'var(--hud-border)',
                      color: showControls ? 'var(--hud-accent)' : 'var(--hud-text)',
                    }}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Controls</span>
                  </button>

                  <button
                    type="button"
                    onClick={onPause}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border transition-colors hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
                    style={{
                      borderColor: 'var(--hud-border)',
                      color: 'var(--hud-text)',
                    }}
                    aria-label="Pause game"
                  >
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * NPC conversation card. Keys: 1-9 pick directly, Arrow Up/Down + Enter pick the
 * highlighted choice; E / Esc close through the engine's existing input path.
 */
function DialoguePanel({
  dialogue,
  onChoose,
  onClose,
}: {
  dialogue: DialogueView;
  onChoose: (index: number) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(0);
  const count = dialogue.choices.length;
  const panelRef = useRef<HTMLDivElement>(null);

  // React only honours autoFocus on form controls; move focus into the dialog for screen readers.
  useEffect(() => panelRef.current?.focus(), []);

  useEffect(() => setSelected(0), [dialogue.line]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
      if (digit && Number(digit[1]) <= count) {
        e.preventDefault();
        onChoose(Number(digit[1]) - 1);
      } else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        e.preventDefault();
        setSelected((i) => (i + (e.code === 'ArrowDown' ? 1 : count - 1)) % count);
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        onChoose(selected);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [count, selected, onChoose]);

  return (
    <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center p-4 bg-black/45">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialogue-speaker"
        ref={panelRef}
        tabIndex={-1}
        className="w-full max-w-lg rounded-lg border p-6 shadow-2xl"
        style={{ backgroundColor: 'var(--hud-surface-strong)', borderColor: 'rgba(216, 163, 74, 0.42)' }}
      >
        <div className="flex items-start justify-between gap-4">
          <h2
            id="dialogue-speaker"
            className="font-display text-xl font-semibold leading-snug"
            style={{ color: 'var(--hud-text)', textWrap: 'balance' }}
          >
            {dialogue.speaker}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md border transition-colors hover:bg-white/10 cursor-pointer"
            style={{ borderColor: 'var(--hud-border)', color: 'var(--hud-muted)' }}
            aria-label="End conversation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-4 text-sm leading-relaxed" style={{ color: '#e6dfd1' }} aria-live="polite">
          {dialogue.line}
        </p>
        <ol className="mt-5 space-y-2">
          {dialogue.choices.map((choice, i) => (
            <li key={choice.label}>
              <button
                type="button"
                onClick={() => onChoose(i)}
                onMouseEnter={() => setSelected(i)}
                aria-current={i === selected ? 'true' : undefined}
                className="w-full text-left px-3 py-2 rounded-md border text-sm transition-colors cursor-pointer"
                style={{
                  borderColor: i === selected ? 'var(--hud-accent)' : 'var(--hud-border)',
                  backgroundColor: i === selected ? 'rgba(216, 163, 74, 0.14)' : 'transparent',
                  color: 'var(--hud-text)',
                }}
              >
                <span className="mr-2 font-semibold" style={{ color: 'var(--hud-accent)' }}>{i + 1}.</span>
                {choice.label}
              </button>
            </li>
          ))}
        </ol>
        <div className="mt-4 text-xs" style={{ color: 'var(--hud-muted)' }}>
          1-{count} or ↑↓ + Enter to choose · E or Esc to leave
        </div>
      </div>
    </div>
  );
}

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
import { useState } from 'react';
import {
  CAMERA_CONFIG,
  LIGHTING_PRESETS,
  LightingPresetId,
  QUALITY_PRESETS,
  QualityPresetId,
  WORLD_CONFIG,
} from '../config/constants';
import { HudSnapshot } from '../core/GameEngine';
import { CompassBar } from './CompassBar';
import { MobileControls } from './MobileControls';

interface HudOverlayProps {
  hud: HudSnapshot;
  isMobile: boolean;
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onSelectLighting: (id: LightingPresetId) => void;
  onSelectQuality: (id: QualityPresetId) => void;
  onChangeSensitivity: (val: number) => void;
  onToggleAudio: () => void;
  onInspect: () => void;
  onCloseLore: () => void;
  onPause: () => void;
  onResume: () => void;
  onVirtualMove: (x: number, z: number) => void;
  onVirtualSprint: (active: boolean) => void;
  onVirtualJump: () => void;
}

const LIGHTING_ORDER: LightingPresetId[] = ['golden', 'mist', 'dusk'];
const QUALITY_ORDER: QualityPresetId[] = ['low', 'medium', 'high'];

export function HudOverlay({
  hud,
  isMobile,
  dockCollapsed,
  onToggleDock,
  onSelectLighting,
  onSelectQuality,
  onChangeSensitivity,
  onToggleAudio,
  onInspect,
  onCloseLore,
  onPause,
  onResume,
  onVirtualMove,
  onVirtualSprint,
  onVirtualJump,
}: HudOverlayProps) {
  const [showControls, setShowControls] = useState(false);

  const interactPromptText = hud.focusedInteractable
    ? hud.focusedInteractable.action === 'toggle_door'
      ? hud.tavernDoorOpen
        ? 'Close Tavern Door'
        : 'Open Tavern Door'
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

      {/* Milestone 2: unobtrusive real-time action combat feedback. */}
      <div className="pointer-events-none fixed bottom-5 left-5 hidden w-48 space-y-2 md:block">
        <div className="text-xs font-semibold text-white/90">Health {hud.combat.health}/{hud.combat.maxHealth}</div>
        <div className="h-2 rounded-full bg-black/70 border border-white/20 overflow-hidden">
          <div className="h-full bg-red-700 transition-all duration-150" style={{ width: `${hud.combat.health / hud.combat.maxHealth * 100}%` }} />
        </div>
        <div className="text-xs font-semibold text-white/90">Stamina {hud.combat.stamina}/{hud.combat.maxStamina}</div>
        <div className="h-2 rounded-full bg-black/70 border border-white/20 overflow-hidden">
          <div className="h-full bg-amber-600 transition-all duration-150" style={{ width: `${hud.combat.stamina / hud.combat.maxStamina * 100}%` }} />
        </div>
        <div className="text-[10px] text-white/70">LMB / F Attack · RMB / R Block · Q Dodge</div>
      </div>
      {hud.combat.respawnNotice && (
        <div className="pointer-events-none fixed left-1/2 top-40 -translate-x-1/2 rounded-md bg-black/75 border border-amber-600/40 px-5 py-3 text-sm text-amber-100 text-center">
          You were defeated. Returned to Oakhaven.
        </div>
      )}
      {hud.combat.enemyAlive && hud.combat.enemyEngaged && (
        <div className="pointer-events-none fixed left-1/2 top-28 -translate-x-1/2 w-52 text-center">
          <div className="text-xs font-semibold text-amber-100 drop-shadow-md">Hollowdeep Restless Guard</div>
          <div className="mt-1 h-2 rounded-full border border-white/30 bg-black/70 overflow-hidden">
            <div className="h-full bg-red-700" style={{ width: `${hud.combat.enemyHealth / hud.combat.enemyMaxHealth * 100}%` }} />
          </div>
        </div>
      )}

      {/* TOP BAR ZONE: Quiet Realm Mark (Left) + Compass (Center) + Mobile Menu (Right) */}
      <div
        className="flex items-start justify-between px-4 sm:px-5 pt-3.5 sm:pt-4 gap-3"
        style={{
          paddingTop: 'max(0.875rem, env(safe-area-inset-top))',
          paddingLeft: 'max(1rem, env(safe-area-inset-left))',
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <div className="pointer-events-none min-w-0">
          <h1
            className="font-display text-sm sm:text-lg font-semibold tracking-wide whitespace-nowrap"
            style={{
              color: 'var(--hud-text)',
              textShadow: '0 2px 10px rgba(0,0,0,0.75)',
            }}
          >
            {WORLD_CONFIG.NAME}
          </h1>
          <div
            className="mt-0.5 flex items-center gap-2 text-[11px] sm:text-xs whitespace-nowrap"
            style={{
              color: 'var(--hud-muted)',
              textShadow: '0 1px 6px rgba(0,0,0,0.85)',
            }}
          >
            <span style={{ color: '#e6dcc9' }}>{hud.currentRegionName}</span>
            <span aria-hidden="true">·</span>
            <span>
              {isMobile
                ? 'Arraste para girar a câmera'
                : hud.pointerLocked
                  ? 'Mouse Look (Esc to pause)'
                  : 'Click or Drag to Orbit'}
            </span>
          </div>
        </div>

        <div className="hidden md:block">
          <CompassBar cameraYaw={hud.cameraYaw} landmarks={hud.landmarks} />
        </div>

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
              aria-label={hud.audioMuted ? 'Ativar áudio' : 'Silenciar áudio'}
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
              aria-label="Abrir menu e opções"
            >
              <Pause className="h-3.5 w-3.5" />
              <span>Menu</span>
            </button>
          </div>
        ) : (
          <div className="hidden md:block w-[180px] shrink-0" />
        )}
      </div>

      {/* UPPER-CENTER REGION DISCOVERY BANNER */}
      <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 text-center px-4">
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
                <span style={{ color: 'var(--hud-muted)' }}>Interact / Door</span>
                <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>E</span>
              </div>
              <div className="flex justify-between gap-2">
                <span style={{ color: 'var(--hud-muted)' }}>Camera / Zoom</span>
                <span className="font-mono-tabular" style={{ color: 'var(--hud-text)' }}>Mouse / Wheel</span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between">
              <span className="text-xs" style={{ color: 'var(--hud-muted)' }}>
                Press Esc to resume
              </span>
              <button
                type="button"
                onClick={onResume}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--hud-accent)',
                  color: '#15171c',
                }}
              >
                <Play className="w-3.5 h-3.5" />
                <span>Resume Exploring</span>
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
      {isMobile && hud.gameState === 'playing' && !hud.activeLore && (
        <MobileControls
          focusedInteractable={hud.focusedInteractable}
          tavernDoorOpen={hud.tavernDoorOpen}
          onMove={onVirtualMove}
          onSprintChange={onVirtualSprint}
          onJump={onVirtualJump}
          onInteract={onInspect}
        />
      )}

      {/* DESKTOP BOTTOM ZONE: Contextual [E] Prompt + Controls Popover + Unified Collapsible Control Dock */}
      {!isMobile && (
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

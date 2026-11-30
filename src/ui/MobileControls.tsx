import { ArrowUp, DoorOpen, Eye, Footprints, Shield, Swords, Wind } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { InteractableDefinition } from '../config/worldData';
import { computeJoystickAxes } from './useIsMobileDisplay';

interface MobileControlsProps {
  focusedInteractable: InteractableDefinition | null;
  tavernDoorOpen: boolean;
  onMove: (x: number, z: number) => void;
  onSprintChange: (active: boolean) => void;
  onJump: () => void;
  onAttack: () => void;
  onDodge: () => void;
  onBlockChange: (active: boolean) => void;
  onInteract: () => void;
}

const JOYSTICK_MAX_RADIUS = 44;

export function MobileControls({
  focusedInteractable,
  tavernDoorOpen,
  onMove,
  onSprintChange,
  onJump,
  onAttack,
  onDodge,
  onBlockChange,
  onInteract,
}: MobileControlsProps) {
  const stickRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [sprinting, setSprinting] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [blocking, setBlocking] = useState(false);

  // Reset virtual inputs if controls unmount (e.g. pausing or opening lore modal)
  useEffect(() => {
    return () => {
      onMove(0, 0);
      onSprintChange(false);
      onBlockChange(false);
    };
  }, [onMove, onSprintChange, onBlockChange]);

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerIdRef.current !== null) return;
    const rect = stickRef.current?.getBoundingClientRect();
    if (!rect) return;

    activePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    setStickActive(true);

    const res = computeJoystickAxes(
      e.clientX - centerRef.current.x,
      e.clientY - centerRef.current.y,
      JOYSTICK_MAX_RADIUS,
    );
    setKnobOffset({ x: res.knobX, y: res.knobY });
    onMove(res.moveX, res.moveZ);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    const res = computeJoystickAxes(
      e.clientX - centerRef.current.x,
      e.clientY - centerRef.current.y,
      JOYSTICK_MAX_RADIUS,
    );
    setKnobOffset({ x: res.knobX, y: res.knobY });
    onMove(res.moveX, res.moveZ);
  };

  const releaseStick = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerIdRef.current = null;
    setStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const handleToggleSprint = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setSprinting((prev) => {
      const next = !prev;
      onSprintChange(next);
      return next;
    });
  };

  const handleJumpDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setJumpPressed(true);
    onJump();
  };

  const handleJumpUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setJumpPressed(false);
  };

  const handleInteractDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    onInteract();
  };

  const handleAttackDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    onAttack();
  };

  const handleDodgeDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    onDodge();
  };

  const handleBlockDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setBlocking(true);
    onBlockChange(true);
  };

  const handleBlockUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setBlocking(false);
    onBlockChange(false);
  };

  const isDoor = focusedInteractable?.action === 'toggle_door';
  const interactLabel = isDoor
    ? tavernDoorOpen
      ? 'Fechar'
      : 'Abrir'
    : 'Inspecionar';

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-15 flex items-end justify-between gap-2 px-3 pb-6 sm:px-5 select-none touch-none"
      style={{
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
        paddingRight: 'max(1.25rem, env(safe-area-inset-right))',
      }}
      aria-label="Mobile touch controls"
    >
      {/* LEFT THUMB: Virtual Analog Movement Stick */}
      <div className="flex flex-col items-center gap-1.5">
        <div
          ref={stickRef}
          onPointerDown={handleStickDown}
          onPointerMove={handleStickMove}
          onPointerUp={releaseStick}
          onPointerCancel={releaseStick}
          role="application"
          aria-label="Joystick de movimento"
          className="pointer-events-auto relative flex h-[112px] w-[112px] sm:h-[124px] sm:w-[124px] items-center justify-center rounded-full border touch-none"
          style={{
            backgroundColor: stickActive ? 'rgba(14, 16, 21, 0.72)' : 'rgba(14, 16, 21, 0.52)',
            borderColor: stickActive ? 'rgba(216, 163, 74, 0.7)' : 'rgba(218, 197, 158, 0.28)',
            boxShadow: 'inset 0 0 22px rgba(0, 0, 0, 0.45)',
          }}
        >
          {/* Subtle cardinal directional notches */}
          <span className="pointer-events-none absolute top-2.5 h-1.5 w-1.5 rounded-full bg-[#dac59e]/35" />
          <span className="pointer-events-none absolute bottom-2.5 h-1.5 w-1.5 rounded-full bg-[#dac59e]/35" />
          <span className="pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full bg-[#dac59e]/35" />
          <span className="pointer-events-none absolute right-2.5 h-1.5 w-1.5 rounded-full bg-[#dac59e]/35" />

          {/* Analog Thumb Knob */}
          <div
            className="pointer-events-none h-12 w-12 rounded-full border-2 shadow-lg transition-colors"
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
              backgroundColor: stickActive ? '#d8a34a' : 'rgba(216, 163, 74, 0.78)',
              borderColor: '#171920',
            }}
          />
        </div>
      </div>

      {/* RIGHT THUMB: Combat, contextual interact, sprint and jump. */}
      <div className="pointer-events-none flex flex-col items-end gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onPointerDown={handleAttackDown}
            className="pointer-events-auto flex h-12 w-12 flex-col items-center justify-center rounded-full border border-amber-400/70 bg-amber-700/85 text-white shadow-lg active:scale-95 touch-none"
            aria-label="Atacar"
          >
            <Swords className="h-4 w-4" />
            <span className="text-[9px]">Atacar</span>
          </button>
          <button
            type="button"
            onPointerDown={handleBlockDown}
            onPointerUp={handleBlockUp}
            onPointerCancel={handleBlockUp}
            onLostPointerCapture={handleBlockUp}
            className="pointer-events-auto flex h-12 w-12 flex-col items-center justify-center rounded-full border shadow-lg touch-none"
            style={{
              backgroundColor: blocking ? '#d8a34a' : 'rgba(14, 16, 21, 0.84)',
              borderColor: blocking ? '#f3d18d' : 'rgba(218, 197, 158, 0.4)',
              color: blocking ? '#15171c' : '#f4efe6',
            }}
            aria-label="Segurar para defender"
            aria-pressed={blocking}
          >
            <Shield className="h-4 w-4" />
            <span className="text-[9px]">Defender</span>
          </button>
          <button
            type="button"
            onPointerDown={handleDodgeDown}
            className="pointer-events-auto flex h-12 w-12 flex-col items-center justify-center rounded-full border border-white/35 bg-slate-950/85 text-white shadow-lg active:scale-95 touch-none"
            aria-label="Esquivar"
          >
            <Wind className="h-4 w-4" />
            <span className="text-[9px]">Esquivar</span>
          </button>
        </div>
        {focusedInteractable && (
          <button
            type="button"
            onPointerDown={handleInteractDown}
            className="pointer-events-auto flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold shadow-lg active:scale-95 touch-none cursor-pointer"
            style={{
              backgroundColor: '#d8a34a',
              borderColor: '#f3d18d',
              color: '#15171c',
            }}
            aria-label={interactLabel}
          >
            {isDoor ? <DoorOpen className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span className="whitespace-nowrap">{interactLabel}</span>
          </button>
        )}

        <div className="flex items-end gap-2">
          {/* Sprint Toggle Button */}
          <button
            type="button"
            onPointerDown={handleToggleSprint}
            className="pointer-events-auto flex h-14 w-14 flex-col items-center justify-center gap-0.5 rounded-full border text-[10px] font-semibold shadow-lg active:scale-95 touch-none cursor-pointer"
            style={{
              backgroundColor: sprinting ? '#d8a34a' : 'rgba(14, 16, 21, 0.78)',
              borderColor: sprinting ? '#f3d18d' : 'rgba(218, 197, 158, 0.32)',
              color: sprinting ? '#15171c' : '#f4efe6',
            }}
            aria-pressed={sprinting}
            aria-label="Alternar corrida"
          >
            <Footprints className="h-4 w-4" />
            <span>Correr</span>
          </button>

          {/* Primary Jump Action Button */}
          <button
            type="button"
            onPointerDown={handleJumpDown}
            onPointerUp={handleJumpUp}
            onPointerCancel={handleJumpUp}
            onPointerLeave={handleJumpUp}
            className="pointer-events-auto flex h-[68px] w-[68px] flex-col items-center justify-center gap-0.5 rounded-full border text-[11px] font-semibold shadow-xl touch-none cursor-pointer"
            style={{
              backgroundColor: jumpPressed ? '#d8a34a' : 'rgba(14, 16, 21, 0.84)',
              borderColor: jumpPressed ? '#f3d18d' : 'rgba(216, 163, 74, 0.58)',
              color: jumpPressed ? '#15171c' : '#f4efe6',
              transform: jumpPressed ? 'scale(0.94)' : 'scale(1)',
            }}
            aria-label="Pular"
          >
            <ArrowUp className="h-5 w-5" />
            <span>Pular</span>
          </button>
        </div>
      </div>
    </div>
  );
}

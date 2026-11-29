import { Castle, Flame, Home, Landmark, Mountain, Trees, Waves } from 'lucide-react';
import { CompassLandmarkMarker } from '../core/GameEngine';
import { RegionIconType } from '../config/worldData';

interface CompassBarProps {
  cameraYaw: number;
  landmarks: CompassLandmarkMarker[];
}

const CARDINALS: { label: string; angle: number; major: boolean }[] = [
  { label: 'N', angle: 0, major: true },
  { label: 'NE', angle: Math.PI * 0.25, major: false },
  { label: 'E', angle: Math.PI * 0.5, major: true },
  { label: 'SE', angle: Math.PI * 0.75, major: false },
  { label: 'S', angle: Math.PI, major: true },
  { label: 'SW', angle: -Math.PI * 0.75, major: false },
  { label: 'W', angle: -Math.PI * 0.5, major: true },
  { label: 'NW', angle: -Math.PI * 0.25, major: false },
];

function wrapAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function LandmarkIcon({ type }: { type: RegionIconType }) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (type) {
    case 'castle':
      return <Castle className={cls} />;
    case 'village':
      return <Home className={cls} />;
    case 'forest':
      return <Trees className={cls} />;
    case 'lake':
    case 'bridge':
      return <Waves className={cls} />;
    case 'cavern':
      return <Mountain className={cls} />;
    case 'ruins':
      return <Landmark className={cls} />;
    default:
      return <Flame className={cls} />;
  }
}

export function CompassBar({ cameraYaw, landmarks }: CompassBarProps) {
  // Camera forward vector is (-sin(yaw), -cos(yaw)):
  // North is (0, -1) -> yaw = 0, East is (1, 0) -> yaw = -PI/2
  const heading = wrapAngle(-cameraYaw);
  const halfFov = Math.PI * 0.44; // Visible compass arc ~160 deg

  // Show nearest/most relevant 4 landmarks within compass view
  const visibleLandmarks = landmarks
    .filter((lm) => Math.abs(lm.relativeAngle) <= halfFov && lm.distance > 14 && lm.distance < 190)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 4);

  return (
    <div
      className="pointer-events-none select-none flex flex-col items-center"
      aria-label="Compass"
    >
      <div
        className="relative h-9 w-[340px] sm:w-[420px] overflow-hidden rounded-md border"
        style={{
          backgroundColor: 'var(--hud-surface)',
          borderColor: 'var(--hud-border)',
        }}
      >
        {/* Center index notch */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-[1.5px] h-2"
          style={{ backgroundColor: 'var(--hud-accent)' }}
        />

        {/* Cardinal Bearings */}
        {CARDINALS.map((c) => {
          const rel = wrapAngle(c.angle - heading);
          if (Math.abs(rel) > halfFov) return null;
          const pct = 50 + (rel / halfFov) * 46;
          return (
            <span
              key={c.label}
              className="absolute top-1.5 -translate-x-1/2 font-mono-tabular tracking-wider"
              style={{
                left: `${pct}%`,
                fontSize: c.major ? '11px' : '10px',
                fontWeight: c.major ? 600 : 400,
                color: c.label === 'N' ? 'var(--hud-accent)' : c.major ? 'var(--hud-text)' : 'var(--hud-muted)',
              }}
            >
              {c.label}
            </span>
          );
        })}

        {/* Nearby Landmark Markers */}
        {visibleLandmarks.map((lm) => {
          const pct = 50 + (lm.relativeAngle / halfFov) * 46;
          const isCenterFocused = Math.abs(lm.relativeAngle) < 0.14;
          return (
            <div
              key={lm.id}
              className="absolute bottom-1 -translate-x-1/2 flex items-center gap-1"
              style={{
                left: `${pct}%`,
                color: isCenterFocused ? 'var(--hud-accent)' : '#e7decb',
                opacity: isCenterFocused ? 1 : 0.78,
              }}
              title={`${lm.name} (${lm.distance}m)`}
            >
              <LandmarkIcon type={lm.icon} />
              <span className="font-mono-tabular text-[10px] leading-none">{lm.distance}m</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

import type { CombatHudSnapshot } from '../combat/CombatSystem';
import type { DisplayStrategy } from './displayStrategy';

function ResourceBar({
  label, current, max, color, compact = false,
}: {
  label: string;
  current: number;
  max: number;
  color: string;
  compact?: boolean;
}) {
  const percent = max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;

  return (
    <div className={compact ? 'space-y-0.5' : 'space-y-1'}>
      <div className={compact ? 'text-[10px] font-semibold text-white/90' : 'text-xs font-semibold text-white/90'}>
        {label} {current}/{max}
      </div>
      <div className="h-2 overflow-hidden rounded-full border border-white/20 bg-black/70">
        <div className={`h-full transition-all duration-150 ${color}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** HUD layout is selected by the display strategy, never by a CSS breakpoint alone. */
export function CombatHud({
  combat, density,
}: {
  combat: CombatHudSnapshot;
  density: DisplayStrategy['hudDensity'];
}) {
  const compact = density === 'compact';

  return (
    <>
      <div
        className={compact
          ? 'pointer-events-none fixed left-3 top-[4.75rem] w-32 space-y-1.5 rounded-md bg-black/40 p-2'
          : 'pointer-events-none fixed bottom-5 left-5 w-48 space-y-2'}
      >
        <ResourceBar label={compact ? 'HP' : 'Health'} current={combat.health}
          max={combat.maxHealth} color="bg-red-700" compact={compact} />
        <ResourceBar label={compact ? 'STA' : 'Stamina'} current={combat.stamina}
          max={combat.maxStamina} color="bg-amber-600" compact={compact} />
        {!compact && <div className="text-[10px] text-white/70">LMB / F Attack · RMB / R Block · Q Dodge</div>}
      </div>

      {combat.respawnNotice && (
        <div className="pointer-events-none fixed left-1/2 top-1/3 z-20 w-max max-w-[90vw] -translate-x-1/2 rounded-md border border-amber-600/40 bg-black/75 px-4 py-3 text-center text-sm text-amber-100">
          You were defeated. Returned to Oakhaven.
        </div>
      )}

      {combat.enemyAlive && combat.enemyEngaged && (
        <div
          className={compact
            ? 'pointer-events-none fixed left-1/2 top-[6.25rem] w-36 -translate-x-1/2 text-center'
            : 'pointer-events-none fixed left-1/2 top-28 w-52 -translate-x-1/2 text-center'}
        >
          <div className={compact
            ? 'text-[10px] font-semibold text-amber-100 drop-shadow-md'
            : 'text-xs font-semibold text-amber-100 drop-shadow-md'}>
            Hollowdeep Restless Guard
          </div>
          <ResourceBar label="Enemy" current={combat.enemyHealth}
            max={combat.enemyMaxHealth} color="bg-red-700" compact={compact} />
        </div>
      )}
    </>
  );
}

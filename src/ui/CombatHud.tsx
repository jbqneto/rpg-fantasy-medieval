import { LOOT_ITEMS } from '../combat/CombatContracts';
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
      <div className={compact
        ? 'text-[10px] font-semibold text-white/90'
        : 'text-xs font-semibold text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]'}>
        {label} {current}/{max}
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={current}
        className="h-2 overflow-hidden rounded-full border border-white/20 bg-black/70"
      >
        <div className={`h-full transition-all duration-150 ${color}`}
          style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

/** Responsive presentation only; enemy health, loot and combat rules stay in CombatSystem. */
export function CombatHud({
  combat, density,
}: {
  combat: CombatHudSnapshot;
  density: DisplayStrategy['hudDensity'];
}) {
  const compact = density === 'compact';

  return (
    <>
      <div className={compact
        ? 'pointer-events-none fixed left-3 top-[4.75rem] w-32 space-y-1.5 rounded-md bg-black/45 p-2'
        : 'pointer-events-none fixed bottom-20 left-5 w-48 space-y-2'}>
        <ResourceBar label={compact ? 'HP' : 'Health'}
          current={combat.health} max={combat.maxHealth} color="bg-red-700" compact={compact} />
        <ResourceBar label={compact ? 'STA' : 'Stamina'}
          current={combat.stamina} max={combat.maxStamina} color="bg-amber-600" compact={compact} />
        {!compact && (
          <div className="text-[10px] text-white/85 [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]">
            LMB / F Attack · RMB / R Block · Q Dodge
          </div>
        )}
        {Object.entries(combat.questItems ?? {}).map(([id, count]) => (
          <div key={id}
            className={compact
              ? 'truncate text-[10px] text-amber-100'
              : 'text-[11px] text-amber-100 [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]'}>
            {LOOT_ITEMS[id]?.label ?? id} ×{count}
          </div>
        ))}
      </div>

      {combat.nearbyLoot && (
        <div role="status" className={compact
          ? 'pointer-events-none fixed left-1/2 top-[11rem] w-max max-w-[85vw] -translate-x-1/2 rounded-md border border-amber-500/50 bg-black/80 px-3 py-1.5 text-center text-xs text-amber-50'
          : 'pointer-events-none fixed bottom-40 left-1/2 -translate-x-1/2 rounded-md border border-amber-500/50 bg-black/75 px-4 py-2 text-sm text-amber-50'}>
          {!compact && <span className="mr-2 rounded bg-amber-500 px-1.5 font-bold text-black">E</span>}
          Pick up {combat.nearbyLoot}
        </div>
      )}
      {combat.lootNotice && (
        <div role="status" className={compact
          ? 'pointer-events-none fixed right-3 top-[4.75rem] max-w-[38vw] rounded-md border border-emerald-500/40 bg-black/80 px-2 py-1 text-[10px] text-emerald-100'
          : 'pointer-events-none fixed right-5 top-28 rounded-md border border-emerald-500/40 bg-black/75 px-4 py-2 text-sm text-emerald-100'}>
          + {combat.lootNotice}
        </div>
      )}
      {combat.respawnNotice && (
        <div role="alert" className="pointer-events-none fixed left-1/2 top-1/3 z-20 w-max max-w-[90vw] -translate-x-1/2 rounded-md border border-amber-600/40 bg-black/75 px-4 py-3 text-center text-sm text-amber-100">
          You were defeated. Returned to Oakhaven.
        </div>
      )}
      {combat.enemyAlive && combat.enemyEngaged && (
        <div className={compact
          ? 'pointer-events-none fixed left-1/2 top-[9.5rem] w-36 -translate-x-1/2 text-center'
          : 'pointer-events-none fixed left-1/2 top-28 w-52 -translate-x-1/2 text-center'}>
          <div className={compact
            ? 'text-[10px] font-semibold text-amber-100 drop-shadow-md'
            : 'text-xs font-semibold text-amber-100 drop-shadow-md'}>
            {combat.enemyName ?? 'Enemy'}
          </div>
          <ResourceBar label="Enemy"
            current={combat.enemyHealth} max={combat.enemyMaxHealth}
            color="bg-red-700" compact={compact} />
        </div>
      )}
    </>
  );
}

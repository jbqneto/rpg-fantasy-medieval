import type { CombatHudSnapshot } from '../combat/CombatSystem';

function ResourceBar({
  label, current, max, color,
}: {
  label: string;
  current: number;
  max: number;
  color: string;
}) {
  const percent = max > 0 ? Math.max(0, Math.min(100, (current / max) * 100)) : 0;

  return (
    <>
      <div className="text-xs font-semibold text-white/90">{label} {current}/{max}</div>
      <div className="h-2 rounded-full bg-black/70 border border-white/20 overflow-hidden">
        <div className={`h-full transition-all duration-150 ${color}`} style={{ width: `${percent}%` }} />
      </div>
    </>
  );
}

/** Presentation-only HUD; gameplay and health rules remain outside React. */
export function CombatHud({ combat }: { combat: CombatHudSnapshot }) {
  return (
    <>
      <div className="pointer-events-none fixed bottom-20 left-5 hidden w-48 space-y-2 md:block">
        <ResourceBar label="Health" current={combat.health} max={combat.maxHealth} color="bg-red-700" />
        <ResourceBar label="Stamina" current={combat.stamina} max={combat.maxStamina} color="bg-amber-600" />
        <div className="text-[10px] text-white/70">LMB / F Attack · RMB / R Block · Q Dodge</div>
      </div>
      {combat.respawnNotice && (
        <div className="pointer-events-none fixed left-1/2 top-40 -translate-x-1/2 rounded-md bg-black/75 border border-amber-600/40 px-5 py-3 text-sm text-amber-100 text-center">
          You were defeated. Returned to Oakhaven.
        </div>
      )}
      {combat.enemyAlive && combat.enemyEngaged && (
        <div className="pointer-events-none fixed left-1/2 top-28 -translate-x-1/2 w-52 text-center">
          <div className="text-xs font-semibold text-amber-100 drop-shadow-md">Hollowdeep Restless Guard</div>
          <ResourceBar label="Enemy" current={combat.enemyHealth} max={combat.enemyMaxHealth} color="bg-red-700" />
        </div>
      )}
    </>
  );
}

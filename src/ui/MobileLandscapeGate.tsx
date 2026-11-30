import { RotateCw, Smartphone } from 'lucide-react';

/**
 * Browsers cannot reliably rotate the physical device. Instead, refuse mobile
 * gameplay in portrait and let the existing resize/orientation listener unlock
 * automatically as soon as the viewport becomes landscape.
 */
export function MobileLandscapeGate() {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-landscape-title"
      aria-describedby="mobile-landscape-description"
      className="pointer-events-auto fixed inset-0 z-[100] flex min-h-[100dvh] flex-col items-center justify-center gap-5 overflow-y-auto bg-[#0e1116] px-8 py-8 text-center text-[#f4efe6]"
      style={{
        paddingTop: 'max(2rem, env(safe-area-inset-top))',
        paddingBottom: 'max(2rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-amber-400/40 bg-amber-400/10">
        <Smartphone className="h-12 w-12 -rotate-90 text-amber-300" strokeWidth={1.6} aria-hidden="true" />
        <RotateCw className="absolute -bottom-2 -right-2 h-9 w-9 rounded-full bg-[#0e1116] p-1.5 text-amber-300" aria-hidden="true" />
      </div>
      <h2 id="mobile-landscape-title" className="font-display text-xl font-semibold tracking-wide">
        Vire o celular para jogar
      </h2>
      <p id="mobile-landscape-description" className="max-w-xs text-sm leading-relaxed text-[#b7aea0]">
        O Vale of Eldermere funciona na horizontal para oferecer mais espaço à
        exploração e aos controles. Gire o aparelho para continuar.
      </p>
      <span className="text-xs text-[#d8a34a]">Modo paisagem obrigatório</span>
    </div>
  );
}

interface TitleBarProps {
  contextoAtual?: string; // ex: "Campanhas · #1327 Kimberly"
  ambiente: 'PROD' | 'HOMOLOG' | 'DEV';
  versao: string;
}

export function TitleBar({ contextoAtual, ambiente, versao }: TitleBarProps) {
  const corAmbiente = ambiente === 'PROD' ? '#5DCAA5' : ambiente === 'HOMOLOG' ? '#EF9F27' : '#888780';

  return (
    <div
      className="app-titlebar h-11 bg-[#32307B] flex items-center pl-3 pr-[140px] gap-2 text-white select-none"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* Logo */}
      {/* Ícone e "pass" usam --accent: laranja no tema claro, laranja Claude no escuro */}
      <svg width="22" height="22" viewBox="0 0 100 100" fill="none" className="shrink-0" aria-hidden="true">
        <defs>
          <linearGradient id="titlebar-bussola-gradient" x1="0" y1="0" x2="100" y2="100">
            <stop offset="0%" style={{ stopColor: 'var(--accent)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--accent)', stopOpacity: 0.55 }} />
          </linearGradient>
        </defs>
        <circle
          cx="50"
          cy="50"
          r="45"
          stroke="url(#titlebar-bussola-gradient)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray="220 283"
          transform="rotate(-90 50 50)"
        />
        <path d="M50 30 L64 55 L50 70 L36 55 Z" style={{ fill: 'var(--accent)' }} />
      </svg>

      {/* Nome do app + contexto */}
      <span className="text-sm font-semibold whitespace-nowrap tracking-tight">
        Com<span style={{ color: 'var(--accent)' }}>pass</span>
      </span>
      {contextoAtual && (
        <>
          <span className="text-white/40 text-sm">—</span>
          <span className="text-sm text-white/70 truncate">{contextoAtual}</span>
        </>
      )}

      {/* Status à direita */}
      <div className="ml-auto flex items-center gap-3 text-xs text-white/70 shrink-0">
        <span className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full" style={{ background: corAmbiente }} />
          GS300GP · {ambiente}
        </span>
        <span>v{versao}</span>
      </div>
    </div>
  );
}
export function ShaajAvatar({ size = 'lg' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dimensions =
    size === 'sm' ? 'h-8 w-8' : size === 'md' ? 'h-12 w-12' : 'h-24 w-24';

  const haloPadding =
    size === 'sm' ? 'p-0.5' : size === 'md' ? 'p-1.5' : 'p-3';

  return (
    <div className={`relative inline-flex items-center justify-center ${haloPadding}`}>
      {size === 'lg' && (
        <>
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-violet-400/35 via-indigo-300/30 to-fuchsia-300/35 blur-xl animate-pulse" />
          <div className="absolute inset-1.5 rounded-full border border-violet-300/60 dark:border-violet-600/40" />
          <div className="absolute inset-3 rounded-full border border-indigo-200/70 dark:border-indigo-700/40" />
        </>
      )}

      <svg
        viewBox="0 0 120 120"
        className={`relative z-10 ${dimensions} drop-shadow-[0_10px_20px_rgba(109,40,217,0.28)]`}
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="shaajBody" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#ede9fe" />
            <stop offset="45%" stopColor="#a78bfa" />
            <stop offset="100%" stopColor="#6d28d9" />
          </radialGradient>
          <linearGradient id="shaajVisor" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#090d1f" />
          </linearGradient>
          <linearGradient id="shaajGlow" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="100%" stopColor="#c084fc" />
          </linearGradient>
        </defs>

        {/* Outer translucent ring */}
        <circle cx="60" cy="60" r="54" fill="url(#shaajBody)" opacity="0.16" />

        {/* Side ear pods */}
        <rect x="11" y="47" width="11" height="26" rx="5.5" fill="#7c3aed" />
        <rect x="98" y="47" width="11" height="26" rx="5.5" fill="#7c3aed" />

        {/* Main smooth bot sphere */}
        <rect x="18" y="22" width="84" height="76" rx="38" fill="url(#shaajBody)" />

        {/* Top soft specular highlight */}
        <ellipse cx="48" cy="33" rx="22" ry="8" fill="#ffffff" opacity="0.35" />

        {/* Dark glossy visor */}
        <rect
          x="29"
          y="40"
          width="62"
          height="38"
          rx="18"
          fill="url(#shaajVisor)"
          stroke="#c4b5fd"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />

        {/* Friendly glowing eyes */}
        <ellipse cx="46" cy="56" rx="5.2" ry="6.8" fill="url(#shaajGlow)" />
        <ellipse cx="74" cy="56" rx="5.2" ry="6.8" fill="url(#shaajGlow)" />
        <circle cx="44.5" cy="53.5" r="1.6" fill="#ffffff" opacity="0.9" />
        <circle cx="72.5" cy="53.5" r="1.6" fill="#ffffff" opacity="0.9" />

        {/* Gentle warm smile */}
        <path
          d="M 52 66 Q 60 72 68 66"
          fill="none"
          stroke="#67e8f9"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

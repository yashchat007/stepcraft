import { useEffect, useState } from 'react';

interface SplashIntroProps {
  onDone: () => void;
}

export function SplashIntro({ onDone }: SplashIntroProps) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), 1850);
    const doneTimer = window.setTimeout(() => onDone(), 2300);

    const handleSkip = () => {
      setExiting(true);
      window.setTimeout(() => onDone(), 220);
    };
    window.addEventListener('keydown', handleSkip, { once: true });

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleSkip);
    };
  }, [onDone]);

  return (
    <div
      onClick={() => {
        setExiting(true);
        window.setTimeout(() => onDone(), 220);
      }}
      className={`fixed inset-0 z-50 bg-black flex flex-col items-center justify-center select-none cursor-pointer transition-all duration-450 ease-out ${
        exiting ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      aria-label="Stepcraft intro animation"
    >
      {/* Animated Geometric Stepcraft Logo */}
      <svg
        width="76"
        height="76"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="mb-5"
      >
        <rect x="2" y="3" width="6" height="6" rx="1.2" fill="#FFFFFF" className="sc-anim-cell-1" />
        <rect x="9" y="3" width="6" height="6" rx="1.2" fill="#27272A" className="sc-anim-cell-2" />
        <rect x="16" y="3" width="6" height="6" rx="1.2" fill="#27272A" className="sc-anim-cell-3" />
        <rect
          x="9"
          y="10.5"
          width="6"
          height="6"
          rx="1.2"
          fill="#FFFFFF"
          className="sc-anim-active-cell"
        />
        <path d="M12 18.5L9.5 21.5H14.5L12 18.5Z" fill="#FFFFFF" className="sc-anim-caret" />
      </svg>

      {/* Wordmark */}
      <h1 className="sc-anim-title text-[26px] font-semibold tracking-[-0.03em] text-white">
        Stepcraft
      </h1>

      {/* Hairline divider */}
      <div className="sc-anim-rule w-16 h-px bg-white/20 my-3" />

      {/* Visualization tagline */}
      <p className="sc-anim-tagline tabular-mono text-[12.5px] tracking-[0.02em] text-[#A1A1AA] text-center px-6">
        Watch every pointer, state, and step come alive.
      </p>
    </div>
  );
}

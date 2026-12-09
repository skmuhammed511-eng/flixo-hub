import { useId, useState } from 'react';

interface HypeButtonProps {
  isHyped: boolean;
  onToggle: () => void;
  hypeLabel: string;
  hypedLabel: string;
  variant?: 'pill' | 'rail' | 'compact';
}

export function HypeButton({
  isHyped,
  onToggle,
  hypeLabel,
  hypedLabel,
  variant = 'pill',
}: HypeButtonProps) {
  const [bursting, setBursting] = useState(false);
  const gradId = useId();

  const handleClick = () => {
    if (!isHyped) {
      setBursting(true);
      window.setTimeout(() => setBursting(false), 560);
    }
    onToggle();
  };

  const emojiIcon = (
    <span className="relative inline-flex items-center justify-center">
      {bursting && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-full border-2 border-[#F472B6] animate-hype-ring"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -top-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-amber-300 animate-hype-ring"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-1.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-pink-400 animate-hype-ring"
          />
        </>
      )}
      <svg
        viewBox="0 0 24 24"
        className={`${variant === 'rail' ? 'h-6 w-6' : 'h-[18px] w-[18px]'} ${
          bursting ? 'animate-hype-pop' : 'transition-transform duration-200'
        }`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="55%" stopColor="#FB7185" />
            <stop offset="100%" stopColor="#EC4899" />
          </linearGradient>
        </defs>
        {isHyped ? (
          <>
            <path
              d="M12 2.2c.4 2.7-1.1 4.6-2.8 6.1-1.6 1.4-2.8 3-2.8 5.2a5.6 5.6 0 0 0 11.2 0c0-2.6-1.4-4.7-3-6.2-.5 1.1-1.3 1.7-2.2 1.8.8-1.9.4-4.7-.4-6.9Z"
              fill={`url(#${gradId})`}
            />
            <path
              d="M12 11.5c-.9.9-1.5 2-1.5 3.1a2.5 2.5 0 0 0 5 0c0-1.3-.9-2.3-1.8-3.2-.2.5-.6.9-1.1 1 .2-.3.1-.7-.6-.9Z"
              fill="#FEF3C7"
            />
          </>
        ) : (
          <>
            <path
              d="M12 2.5c.35 2.5-1.05 4.35-2.65 5.8-1.55 1.35-2.75 2.9-2.75 5.1a5.4 5.4 0 0 0 10.8 0c0-2.45-1.3-4.45-2.8-5.9-.5.95-1.2 1.55-2.05 1.65.65-1.85.3-4.55-.55-6.65Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M10.4 15.2c.45.55 1.05.85 1.6.85s1.15-.3 1.6-.85"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </>
        )}
      </svg>
    </span>
  );

  if (variant === 'rail') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={isHyped}
        aria-label={isHyped ? hypedLabel : hypeLabel}
        className="flex flex-col items-center gap-1 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] rounded-xl"
      >
        <span
          className={`flex h-11 w-11 items-center justify-center rounded-full backdrop-blur-sm transition-all duration-200 ${
            isHyped
              ? 'bg-[#EC4899]/90 text-white shadow-lg shadow-[#EC4899]/35'
              : 'bg-black/55 text-zinc-400 hover:bg-black/80 hover:text-zinc-200'
          }`}
        >
          {emojiIcon}
        </span>
        <span className="text-[11px] font-semibold">
          {isHyped ? hypedLabel : hypeLabel}
        </span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isHyped}
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold transition-all duration-200 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] whitespace-nowrap shrink-0 ${
        variant === 'compact'
          ? 'min-h-[34px] px-3 py-1 text-xs'
          : 'min-h-[38px] px-4 py-1.5 text-xs'
      } ${
        isHyped
          ? 'border border-[#EC4899]/45 bg-[#EC4899]/20 text-[#F472B6]'
          : 'border border-white/10 bg-white/[0.05] text-zinc-400 hover:bg-white/[0.1] hover:text-zinc-200'
      }`}
    >
      {emojiIcon}
      <span>{isHyped ? hypedLabel : hypeLabel}</span>
    </button>
  );
}

import { Check } from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import { formatSupporterCount } from '../utils/format';

interface SupportButtonProps {
  isSupported: boolean;
  isPending: boolean;
  supporterCount?: number;
  showCount?: boolean;
  onToggle: () => void;
  t: TranslationStrings;
  size?: 'sm' | 'md';
}

export function SupportButton({
  isSupported,
  isPending,
  supporterCount,
  showCount = false,
  onToggle,
  t,
  size = 'md',
}: SupportButtonProps) {
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={onToggle}
      aria-pressed={isSupported}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-display font-bold uppercase tracking-wider text-white transition-all duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] whitespace-nowrap shrink-0 ${
        size === 'sm' ? 'min-h-[36px] px-4 py-1.5 text-xs' : 'min-h-[42px] px-5 py-2 text-sm'
      } ${
        isSupported
          ? 'border border-[#EC4899]/60 bg-[#1F1A24] hover:bg-[#2A2230]'
          : 'bg-[#EC4899] shadow-lg shadow-[#EC4899]/25 hover:bg-[#DB2777]'
      }`}
    >
      {isSupported && <Check className="h-3.5 w-3.5 text-[#F472B6]" />}
      <span>{isSupported ? t.supported : t.support}</span>
      {showCount && typeof supporterCount === 'number' && (
        <span className="border-l border-white/25 pl-2 font-mono text-xs font-semibold tabular-nums">
          {formatSupporterCount(supporterCount)}
        </span>
      )}
    </button>
  );
}

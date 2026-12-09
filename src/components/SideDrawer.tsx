import { useEffect } from 'react';
import {
  ExternalLink,
  Globe,
  Lock,
  PlaySquare,
  Plus,
  Sliders,
  X,
} from 'lucide-react';
import { YOUTUBE_CHANNELS } from '../constants/youtubeChannels';
import { LANGUAGE_OPTIONS, TranslationStrings } from '../i18n/translations';
import type { LanguageCode } from '../types';

interface SideDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  autoplayNext: boolean;
  onToggleAutoplay: () => void;
  isOwnerUnlocked: boolean;
  onOpenOwnerStudio: () => void;
  t: TranslationStrings;
}

export function SideDrawer({
  isOpen,
  onClose,
  language,
  onChangeLanguage,
  autoplayNext,
  onToggleAutoplay,
  isOwnerUnlocked,
  onOpenOwnerStudio,
  t,
}: SideDrawerProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <div
      aria-hidden={!isOpen}
      className={`fixed inset-0 z-50 transition-opacity duration-200 ${
        isOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-sm"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu and Settings"
        className={`absolute right-0 top-0 flex h-full w-full max-w-sm flex-col border-l border-white/10 bg-[#111115] shadow-2xl transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <h2 className="font-display text-lg font-semibold text-white">
            {t.settings} & {t.youtubeChannels}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* 4 YouTube Channel Cards */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {t.youtubeChannels}
            </h3>
            <div className="mt-3 space-y-3">
              {YOUTUBE_CHANNELS.map((channel) => (
                <div
                  key={channel.id}
                  className="rounded-xl border border-white/[0.08] bg-[#18181D] p-4"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={channel.logoUrl}
                      alt={channel.name}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded-full border border-white/15 bg-black object-cover"
                    />
                    <div className="min-w-0">
                      <h4 className="font-display text-sm font-semibold text-white truncate">
                        {channel.name}
                      </h4>
                      <p className="text-xs text-zinc-400">{channel.subtitle}</p>
                    </div>
                  </div>

                  <a
                    href={channel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3.5 flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#EC4899] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DB2777] whitespace-nowrap"
                  >
                    <PlaySquare className="h-4 w-4 shrink-0" />
                    <span>{t.openInYtChannel}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" />
                  </a>
                </div>
              ))}
            </div>
          </div>

          {/* Language Settings */}
          <div className="border-t border-white/[0.08] pt-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Globe className="h-3.5 w-3.5" />
              <span>{t.language}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => onChangeLanguage(opt.code)}
                  className={`min-h-[40px] rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    language === opt.code
                      ? 'border-[#EC4899] bg-[#EC4899]/15 text-white'
                      : 'border-white/10 bg-[#18181D] text-zinc-300 hover:border-white/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Playback & App Settings */}
          <div className="border-t border-white/[0.08] pt-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Sliders className="h-3.5 w-3.5" />
              <span>{t.settings}</span>
            </div>

            <button
              type="button"
              onClick={onToggleAutoplay}
              role="switch"
              aria-checked={autoplayNext}
              className="flex w-full items-center justify-between rounded-xl border border-white/[0.08] bg-[#18181D] px-4 py-3 text-left"
            >
              <span className="text-sm font-medium text-zinc-200">
                {t.autoplayNext}
              </span>
              <span
                className={`inline-flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${
                  autoplayNext ? 'bg-[#EC4899]' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full bg-white transition-transform ${
                    autoplayNext ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOwnerStudio();
              }}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/[0.09]"
            >
              {isOwnerUnlocked ? (
                <>
                  <Plus className="h-4 w-4 text-[#F472B6]" />
                  <span>{t.ownerStudio}</span>
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4 text-zinc-400" />
                  <span>{t.ownerStudio}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

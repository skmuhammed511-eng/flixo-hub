import { ExternalLink, Youtube } from 'lucide-react';
import { YOUTUBE_CHANNELS } from '../constants/youtubeChannels';
import type { TranslationStrings } from '../i18n/translations';

interface LinksPageProps {
  t: TranslationStrings;
}

export function LinksPage({ t }: LinksPageProps) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="font-display text-2xl font-bold text-white [text-wrap:balance]">
          {t.youtubeChannels}
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Explore and subscribe to all 4 official YouTube channels directly.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {YOUTUBE_CHANNELS.map((ch) => (
          <div
            key={ch.id}
            className="flex items-center gap-4 rounded-2xl border border-white/[0.08] bg-[#131317] p-4 transition-colors hover:border-white/20"
          >
            <img
              src={ch.logoUrl}
              alt={ch.name}
              referrerPolicy="no-referrer"
              className="h-18 w-18 shrink-0 rounded-full border border-white/15 bg-black object-cover sm:h-20 sm:w-20"
            />

            <div className="min-w-0 flex-1 space-y-2.5">
              <div>
                <h2 className="font-display text-base font-bold text-white truncate sm:text-lg">
                  {ch.name}
                </h2>
                <p className="text-xs text-zinc-400 truncate">{ch.subtitle}</p>
              </div>

              <a
                href={ch.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#EC4899] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DB2777] whitespace-nowrap shrink-0"
              >
                <Youtube className="h-4 w-4 shrink-0" />
                <span>{t.openInYtChannel}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-85" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

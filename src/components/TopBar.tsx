import { Bell, Menu, Search } from 'lucide-react';
import type { ChannelConfig } from '../types';

const DEFAULT_LOGO = '/assets/aistudio/file_0000000040408211a51f30994010868e_d1aaa090.png';

interface TopBarProps {
  channel: ChannelConfig;
  hasUnreadNotifications: boolean;
  onLogoClick: () => void;
  onOpenNotifications: () => void;
  onOpenSearch: () => void;
  onOpenMenu: () => void;
}

export function TopBar({
  channel,
  hasUnreadNotifications,
  onLogoClick,
  onOpenNotifications,
  onOpenSearch,
  onOpenMenu,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#09090B]/95 backdrop-blur-md">
      <div className="mx-auto flex h-12 max-w-7xl items-center justify-between gap-4 px-3 sm:px-6">
        {/* Left: Channel Logo + Uppercase Name */}
        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center gap-2.5 rounded-lg py-1 pr-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] shrink-0"
        >
          <img
            src={channel.logoUrl || DEFAULT_LOGO}
            alt={channel.name || 'FLIXO'}
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-full object-cover border border-white/15"
          />
          <span className="max-w-[160px] truncate font-display text-lg font-bold uppercase tracking-wider text-white whitespace-nowrap sm:max-w-xs sm:text-xl">
            {channel.name || 'FLIXO'}
          </span>
        </button>

        {/* Right: Notification, Search, Menu */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899]"
          >
            <Bell className="h-5 w-5" />
            {hasUnreadNotifications && (
              <span
                aria-hidden="true"
                className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#EC4899]"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Search"
            className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899]"
          >
            <Search className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Menu and settings"
            className="flex h-10 w-10 items-center justify-center rounded-full text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899]"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </div>
    </header>
  );
}

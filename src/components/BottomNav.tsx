import { Clapperboard, Home, Link2, Tv, User } from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type { MainTab } from '../types';

interface BottomNavProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  t: TranslationStrings;
}

export function BottomNav({ activeTab, onSelectTab, t }: BottomNavProps) {
  const items: { id: MainTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'shorts', label: t.navShorts, icon: Clapperboard },
    { id: 'flixo', label: t.navFlixo, icon: Tv },
    { id: 'links', label: t.navLinks, icon: Link2 },
    { id: 'profile', label: t.navProfile, icon: User },
  ];

  return (
    <nav
      aria-label="Primary Bottom Navigation"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/[0.08] bg-[#09090B]/95 backdrop-blur-md"
    >
      <div className="mx-auto grid h-14 max-w-2xl grid-cols-5 items-center px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 px-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] ${
                isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon
                className={`h-5 w-5 ${
                  isActive ? 'text-[#EC4899]' : 'text-current'
                }`}
              />
              <span className="max-w-full truncate text-[10px] font-medium leading-tight tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

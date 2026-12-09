import { useEffect } from 'react';
import { Bell, Film, MessageSquare, Radio, X } from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type { ChannelConfig, PostItem, VideoItem } from '../types';
import { formatRelativeDate } from '../utils/format';

interface NotificationsModalProps {
  isOpen: boolean;
  onClose: () => void;
  channel: ChannelConfig;
  videos: VideoItem[];
  posts: PostItem[];
  onOpenVideo: (video: VideoItem) => void;
  onOpenPosts: () => void;
  onOpenLive: () => void;
  t: TranslationStrings;
}

export function NotificationsModal({
  isOpen,
  onClose,
  channel,
  videos,
  posts,
  onOpenVideo,
  onOpenPosts,
  onOpenLive,
  t,
}: NotificationsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const recentFeed = [
    ...videos.slice(0, 6).map((v) => ({
      id: `v-${v.id}`,
      kind: 'video' as const,
      title: v.title,
      date: v.createdAt,
      video: v,
    })),
    ...posts.slice(0, 6).map((p) => ({
      id: `p-${p.id}`,
      kind: 'post' as const,
      title: p.text || 'New photo post',
      date: p.createdAt,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.notifications}
      className="fixed inset-0 z-50 flex items-start justify-end bg-black/60 p-3 pt-14 backdrop-blur-xs sm:p-6 sm:pt-16"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-white/10 bg-[#121216] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-[#F472B6]" />
            <h2 className="font-display text-sm font-semibold text-white">
              {t.notifications}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto divide-y divide-white/[0.06]">
          {channel.live.isLive && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenLive();
              }}
              className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04]"
            >
              <Radio className="mt-0.5 h-4 w-4 shrink-0 text-[#EC4899]" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {channel.live.title || `${channel.name} is Live`}
                </p>
                <p className="text-xs text-[#F472B6]">Live now</p>
              </div>
            </button>
          )}

          {recentFeed.length === 0 && !channel.live.isLive ? (
            <div className="px-5 py-10 text-center text-sm text-zinc-400">
              No updates yet.
            </div>
          ) : (
            recentFeed.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onClose();
                  if (item.kind === 'video') {
                    onOpenVideo(item.video);
                  } else {
                    onOpenPosts();
                  }
                }}
                className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04]"
              >
                {item.kind === 'video' ? (
                  <Film className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                ) : (
                  <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-zinc-100 line-clamp-2">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">
                    {formatRelativeDate(item.date)}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

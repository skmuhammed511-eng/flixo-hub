import { useEffect, useState } from 'react';
import {
  Check,
  Film,
  MessageSquare,
  Search,
  Smartphone,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type { PostItem, PublicProfile, VideoItem } from '../types';
import { formatCompactNumber, formatRelativeDate } from '../utils/format';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  videos: VideoItem[];
  posts: PostItem[];
  profiles: PublicProfile[];
  friendedProfileIds: string[];
  myProfileId?: string;
  onSelectVideo: (video: VideoItem) => void;
  onSelectPost: () => void;
  onToggleFriend: (profileId: string) => void;
  t: TranslationStrings;
}

export function SearchModal({
  isOpen,
  onClose,
  videos,
  posts,
  profiles,
  friendedProfileIds,
  myProfileId,
  onSelectVideo,
  onSelectPost,
  onToggleFriend,
  t,
}: SearchModalProps) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();

  const matchedProfiles = q
    ? profiles.filter(
        (p) =>
          p.displayName.toLowerCase().includes(q) ||
          p.channelName.toLowerCase().includes(q)
      )
    : profiles.slice(0, 4);

  const matchedVideos = q
    ? videos.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q)
      )
    : videos.slice(0, 6);

  const matchedPosts = q
    ? posts.filter((p) => p.text.toLowerCase().includes(q))
    : [];

  const hasResults =
    matchedProfiles.length > 0 ||
    matchedVideos.length > 0 ||
    matchedPosts.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/80 p-3 pt-14 backdrop-blur-sm sm:p-6 sm:pt-16"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#121216] shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3">
          <Search className="h-5 w-5 shrink-0 text-zinc-400" />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] overflow-y-auto divide-y divide-white/[0.06]">
          {!hasResults ? (
            <div className="px-6 py-12 text-center text-sm text-zinc-400">
              No matching videos, posts, or profiles found.
            </div>
          ) : (
            <>
              {/* Profiles Results */}
              {matchedProfiles.length > 0 && (
                <div className="py-1">
                  <p className="px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    {t.profiles}
                  </p>
                  {matchedProfiles.map((prof) => {
                    const isFriended = friendedProfileIds.includes(prof.id);
                    const isSelf = myProfileId === prof.id;
                    return (
                      <div
                        key={prof.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-white/[0.04]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {prof.avatarDataUrl ? (
                            <img
                              src={prof.avatarDataUrl}
                              alt={prof.displayName}
                              className="h-9 w-9 shrink-0 rounded-full object-cover border border-white/15"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-zinc-400">
                              <User className="h-4 w-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">
                              {prof.displayName}
                            </p>
                            <p className="text-xs text-zinc-400 truncate tabular-nums">
                              {prof.channelName ? `${prof.channelName} · ` : ''}
                              {formatCompactNumber(prof.friendCount)} {t.friends}
                            </p>
                          </div>
                        </div>

                        {!isSelf && (
                          <button
                            type="button"
                            onClick={() => onToggleFriend(prof.id)}
                            className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-semibold transition-colors ${
                              isFriended
                                ? 'border border-white/15 bg-white/[0.08] text-white'
                                : 'bg-[#EC4899] text-white hover:bg-[#DB2777]'
                            }`}
                          >
                            {isFriended ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-[#F472B6]" />
                                <span>{t.friended}</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="h-3.5 w-3.5" />
                                <span>{t.friend}</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Video Results */}
              {matchedVideos.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectVideo(video);
                  }}
                  className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
                >
                  {video.format === 'short' ? (
                    <Smartphone className="h-4 w-4 shrink-0 text-[#F472B6]" />
                  ) : (
                    <Film className="h-4 w-4 shrink-0 text-zinc-400" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">
                      {video.title}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {formatRelativeDate(video.createdAt)}
                    </p>
                  </div>
                </button>
              ))}

              {/* Post Results */}
              {matchedPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectPost();
                  }}
                  className="flex w-full items-center gap-3.5 px-4 py-3 text-left transition-colors hover:bg-white/[0.04]"
                >
                  <MessageSquare className="h-4 w-4 shrink-0 text-zinc-400" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">
                      {post.text || 'Photo post'}
                    </p>
                    <p className="text-xs text-zinc-400">
                      {formatRelativeDate(post.createdAt)}
                    </p>
                  </div>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

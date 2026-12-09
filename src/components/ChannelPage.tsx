import { useState } from 'react';
import {
  Clapperboard,
  Film,
  ImagePlus,
  ListVideo,
  Play,
  Radio,
  Settings,
} from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type {
  ChannelConfig,
  ChannelSubTab,
  CommentItem,
  PlaylistItem,
  PostItem,
  VideoItem,
  VisitorProfile,
} from '../types';
import {
  formatDuration,
  formatRelativeDate,
  formatSupporterCount,
  resolveVideoPosterUrl,
} from '../utils/format';
import { FeatureUpdatingBanner } from './FeatureUpdatingBanner';
import { PostCard } from './PostCard';
import { SupportButton } from './SupportButton';

const DEFAULT_LOGO = '/assets/aistudio/file_0000000040408211a51f30994010868e_d1aaa090.png';

interface ChannelPageProps {
  channel: ChannelConfig;
  videos: VideoItem[];
  posts: PostItem[];
  playlists: PlaylistItem[];
  comments: CommentItem[];
  visitorProfile: VisitorProfile;
  subTab: ChannelSubTab;
  onSubTabChange: (tab: ChannelSubTab) => void;
  isSupported: boolean;
  isSupportPending: boolean;
  hypedPostIds: string[];
  votedPolls: Record<string, string>;
  isOwnerUnlocked: boolean;
  ownerToken: string | null;
  onToggleSupport: () => void;
  onSelectVideo: (video: VideoItem) => void;
  onOpenShort: (shortId: string) => void;
  onTogglePostHype: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onShare: (title: string) => void;
  onDeletePost: (post: PostItem) => void;
  onCommentAdded: (comment: CommentItem) => void;
  onCommentDeleted: (commentId: string) => void;
  onOpenChannelSettings: () => void;
  t: TranslationStrings;
}

export function ChannelPage({
  channel,
  videos,
  posts,
  playlists,
  comments,
  visitorProfile,
  subTab,
  onSubTabChange,
  isSupported,
  isSupportPending,
  hypedPostIds,
  votedPolls,
  isOwnerUnlocked,
  ownerToken,
  onToggleSupport,
  onSelectVideo,
  onOpenShort,
  onTogglePostHype,
  onVotePoll,
  onShare,
  onDeletePost,
  onCommentAdded,
  onCommentDeleted,
  onOpenChannelSettings,
  t,
}: ChannelPageProps) {
  const [expandedPlaylistId, setExpandedPlaylistId] = useState<string | null>(null);

  const longVideos = videos.filter((v) => v.format === 'long');
  const shortVideos = videos.filter((v) => v.format === 'short');

  const subTabs: { id: ChannelSubTab; label: string }[] = [
    { id: 'home', label: t.home },
    { id: 'videos', label: t.videos },
    { id: 'shorts', label: t.shorts },
    { id: 'live', label: t.live },
    { id: 'posts', label: t.posts },
    { id: 'playlists', label: t.playlists },
  ];

  return (
    <div className="mx-auto max-w-7xl pb-12">
      {/* Banner */}
      <div
        onClick={() => {
          if (isOwnerUnlocked) onOpenChannelSettings();
        }}
        className={`relative h-36 w-full overflow-hidden bg-zinc-900 sm:h-48 lg:h-56 ${
          isOwnerUnlocked ? 'cursor-pointer' : ''
        }`}
      >
        {channel.bannerUrl ? (
          <img
            src={channel.bannerUrl}
            alt={`${channel.name} banner`}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        ) : (
          <div
            aria-hidden="true"
            className="h-full w-full bg-gradient-to-br from-[#1B1024] via-[#121218] to-[#09090B]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/35 to-transparent" />
        {isOwnerUnlocked && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenChannelSettings();
            }}
            aria-label={channel.bannerUrl ? 'Change channel banner' : 'Set channel banner'}
            className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/65 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-black/85"
          >
            <ImagePlus className="h-3.5 w-3.5 text-[#F472B6]" />
            <span>{channel.bannerUrl ? 'Change Banner' : 'Set Banner'}</span>
          </button>
        )}
      </div>

      {/* Channel Identity Header */}
      <div className="px-4 sm:px-6 lg:px-8">
        <div className="relative -mt-10 flex flex-col gap-5 sm:-mt-12 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            {isOwnerUnlocked ? (
              <button
                type="button"
                onClick={onOpenChannelSettings}
                aria-label="Change channel logo"
                className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-[#09090B] shadow-xl sm:h-24 sm:w-24"
              >
                <img
                  src={channel.logoUrl || DEFAULT_LOGO}
                  alt={channel.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                  Change Logo
                </span>
              </button>
            ) : (
              <img
                src={channel.logoUrl || DEFAULT_LOGO}
                alt={channel.name}
                referrerPolicy="no-referrer"
                className="h-20 w-20 shrink-0 rounded-full border-2 border-[#09090B] object-cover shadow-xl sm:h-24 sm:w-24"
              />
            )}
            <div className="min-w-0 max-w-2xl">
              <div className="flex items-center gap-3">
                <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
                  {channel.name}
                </h1>
                {isOwnerUnlocked && (
                  <button
                    type="button"
                    onClick={onOpenChannelSettings}
                    aria-label="Edit channel"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 text-xs font-medium text-zinc-300 hover:text-white"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>
              <p className="mt-1 text-xs text-zinc-400 tabular-nums sm:text-sm">
                {formatSupporterCount(channel.supporterCount)} {t.supporters} ·{' '}
                {videos.length} {t.videos} · {posts.length} {t.posts}
              </p>
              {channel.bio && (
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  {channel.bio}
                </p>
              )}
            </div>
          </div>

          <div className="shrink-0">
            <SupportButton
              isSupported={isSupported}
              isPending={isSupportPending}
              supporterCount={channel.supporterCount}
              showCount
              onToggle={onToggleSupport}
              t={t}
            />
          </div>
        </div>

        {/* 6 Channel Sub-Tabs: Home, Videos, Shorts, Live, Posts, Playlists */}
        <div
          role="tablist"
          aria-label="Channel sections"
          className="mt-6 flex items-center gap-1 overflow-x-auto border-b border-white/[0.08]"
        >
          {subTabs.map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onSubTabChange(tab.id)}
                className={`relative min-h-[42px] px-4 py-2 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {tab.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#EC4899]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Sub-Tab Content */}
        <div className="mt-6">
          {subTab === 'home' && (
            <div className="space-y-8">
              {longVideos.length === 0 && shortVideos.length === 0 && posts.length === 0 ? (
                <div className="rounded-2xl border border-white/[0.08] bg-[#131317] p-10 text-center text-sm text-zinc-400">
                  {t.noVideosYet}
                </div>
              ) : (
                <>
                  {longVideos[0] && (
                    <div className="grid grid-cols-1 gap-5 rounded-2xl border border-white/[0.08] bg-[#131317] p-4 lg:grid-cols-12">
                      <button
                        type="button"
                        onClick={() => onSelectVideo(longVideos[0])}
                        className="relative aspect-video overflow-hidden rounded-xl bg-black lg:col-span-6"
                      >
                        {resolveVideoPosterUrl(longVideos[0]) ? (
                          <img
                            src={resolveVideoPosterUrl(longVideos[0])!}
                            alt={longVideos[0].title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        ) : longVideos[0].videoUrl.startsWith('firestore://') ? (
                          <div className="flex h-full w-full items-center justify-center bg-[#18181D] text-zinc-500">
                            <Film className="h-10 w-10" />
                          </div>
                        ) : (
                          <video
                            src={`${longVideos[0].videoUrl}#t=0.5`}
                            preload="metadata"
                            muted
                            playsInline
                            className="h-full w-full object-cover"
                          />
                        )}
                        <span className="absolute inset-0 flex items-center justify-center bg-black/25">
                          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EC4899] text-white">
                            <Play className="ml-0.5 h-5 w-5 fill-current" />
                          </span>
                        </span>
                      </button>
                      <div className="flex flex-col justify-center lg:col-span-6">
                        <h3 className="font-display text-lg font-bold text-white">
                          {longVideos[0].title}
                        </h3>
                        <p className="mt-1 text-xs text-zinc-400">
                          {formatRelativeDate(longVideos[0].createdAt)}
                        </p>
                        {longVideos[0].description && (
                          <p className="mt-3 text-sm text-zinc-300 line-clamp-3">
                            {longVideos[0].description}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {shortVideos.length > 0 && (
                    <div>
                      <h3 className="mb-3 font-display text-base font-bold text-white">
                        {t.shorts}
                      </h3>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
                        {shortVideos.slice(0, 5).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => onOpenShort(s.id)}
                            className="relative aspect-[9/16] overflow-hidden rounded-xl border border-white/[0.08] bg-black text-left"
                          >
                            {resolveVideoPosterUrl(s) ? (
                              <img
                                src={resolveVideoPosterUrl(s)!}
                                alt={s.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                            ) : s.videoUrl.startsWith('firestore://') ? (
                              <div className="flex h-full w-full items-center justify-center bg-[#18181D] text-zinc-500">
                                <Clapperboard className="h-8 w-8" />
                              </div>
                            ) : (
                              <video
                                src={`${s.videoUrl}#t=0.5`}
                                preload="metadata"
                                muted
                                playsInline
                                className="h-full w-full object-cover"
                              />
                            )}
                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-2.5">
                              <p className="text-xs font-semibold text-white line-clamp-2">
                                {s.title}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {subTab === 'videos' && (
            channel.updatingFeatures?.videos && !isOwnerUnlocked ? (
              <FeatureUpdatingBanner featureName={t.videos} compact />
            ) : longVideos.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#131317] p-10 text-center text-sm text-zinc-400">
                {t.noVideosYet}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {longVideos.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectVideo(v)}
                    className="group overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131317] text-left transition-colors hover:border-white/20"
                  >
                    <div className="relative aspect-video bg-black">
                      {resolveVideoPosterUrl(v) ? (
                        <img
                          src={resolveVideoPosterUrl(v)!}
                          alt={v.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : v.videoUrl.startsWith('firestore://') ? (
                        <div className="flex h-full w-full items-center justify-center bg-[#18181D] text-zinc-500">
                          <Film className="h-9 w-9" />
                        </div>
                      ) : (
                        <video
                          src={`${v.videoUrl}#t=0.5`}
                          preload="metadata"
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      )}
                      {v.durationSeconds > 0 && (
                        <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 font-mono text-xs text-white tabular-nums">
                          {formatDuration(v.durationSeconds)}
                        </span>
                      )}
                    </div>
                    <div className="p-3.5">
                      <h3 className="font-display text-sm font-semibold text-white line-clamp-2 group-hover:text-[#F472B6]">
                        {v.title}
                      </h3>
                      <p className="mt-1 text-xs text-zinc-400">
                        {formatRelativeDate(v.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )
          )}

          {subTab === 'shorts' && (
            channel.updatingFeatures?.shorts && !isOwnerUnlocked ? (
              <FeatureUpdatingBanner featureName={t.shorts} compact />
            ) : shortVideos.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#131317] p-10 text-center text-sm text-zinc-400">
                {t.noShortsYet}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {shortVideos.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onOpenShort(s.id)}
                    className="relative aspect-[9/16] overflow-hidden rounded-2xl border border-white/[0.08] bg-black text-left"
                  >
                    {resolveVideoPosterUrl(s) ? (
                      <img
                        src={resolveVideoPosterUrl(s)!}
                        alt={s.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : s.videoUrl.startsWith('firestore://') ? (
                      <div className="flex h-full w-full items-center justify-center bg-[#18181D] text-zinc-500">
                        <Clapperboard className="h-8 w-8" />
                      </div>
                    ) : (
                      <video
                        src={`${s.videoUrl}#t=0.5`}
                        preload="metadata"
                        muted
                        playsInline
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3">
                      <p className="text-xs font-semibold text-white line-clamp-2">
                        {s.title}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )
          )}

          {subTab === 'live' && (
            channel.live.isLive ? (
              <div className="rounded-2xl border border-[#EC4899]/40 bg-[#151218] p-6">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F472B6]">
                  <Radio className="h-4 w-4" />
                  <span>Live Now</span>
                </div>
                <h3 className="mt-2 font-display text-xl font-bold text-white">
                  {channel.live.title || `${channel.name} Live Stream`}
                </h3>
                {channel.live.description && (
                  <p className="mt-2 text-sm text-zinc-300">
                    {channel.live.description}
                  </p>
                )}
                {channel.live.streamUrl && (
                  <a
                    href={channel.live.streamUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#EC4899] px-5 py-2 text-sm font-semibold text-white hover:bg-[#DB2777]"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Watch Live Stream</span>
                  </a>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-[#131317] px-6 py-12 text-center">
                <Radio className="h-7 w-7 text-zinc-500" />
                <p className="mt-3 text-sm font-medium text-zinc-300">
                  {t.noLiveNow}
                </p>
              </div>
            )
          )}

          {subTab === 'posts' && (
            channel.updatingFeatures?.posts && !isOwnerUnlocked ? (
              <FeatureUpdatingBanner featureName={t.posts} compact />
            ) : posts.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#131317] p-10 text-center text-sm text-zinc-400">
                {t.noPostsYet}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    channel={channel}
                    isHyped={hypedPostIds.includes(post.id)}
                    votedOptionId={votedPolls[post.id] || null}
                    comments={comments}
                    visitorProfile={visitorProfile}
                    isOwnerUnlocked={isOwnerUnlocked}
                    ownerToken={ownerToken}
                    onToggleHype={onTogglePostHype}
                    onVotePoll={onVotePoll}
                    onShare={onShare}
                    onDeletePost={onDeletePost}
                    onCommentAdded={onCommentAdded}
                    onCommentDeleted={onCommentDeleted}
                    t={t}
                  />
                ))}
              </div>
            )
          )}

          {subTab === 'playlists' && (
            playlists.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-[#131317] px-6 py-12 text-center">
                <ListVideo className="h-7 w-7 text-zinc-500" />
                <p className="mt-3 text-sm text-zinc-400">{t.noPlaylistsYet}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {playlists.map((pl) => {
                  const plVideos = videos.filter((v) => v.playlistId === pl.id);
                  const isExpanded = expandedPlaylistId === pl.id;
                  return (
                    <div
                      key={pl.id}
                      className="rounded-2xl border border-white/[0.08] bg-[#131317] p-4"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedPlaylistId(isExpanded ? null : pl.id)
                        }
                        className="flex w-full items-center justify-between gap-4 text-left"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EC4899]/15 text-[#F472B6]">
                            <ListVideo className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="font-display text-base font-semibold text-white truncate">
                              {pl.title}
                            </h3>
                            <p className="text-xs text-zinc-400 tabular-nums">
                              {plVideos.length} {t.videos}
                              {pl.description ? ` · ${pl.description}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-semibold text-[#F472B6]">
                          {isExpanded ? 'Hide' : 'View'}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-4 sm:grid-cols-2 lg:grid-cols-3">
                          {plVideos.length === 0 ? (
                            <p className="text-xs text-zinc-500">
                              No videos assigned to this playlist yet.
                            </p>
                          ) : (
                            plVideos.map((v) => (
                              <button
                                key={v.id}
                                type="button"
                                onClick={() =>
                                  v.format === 'short'
                                    ? onOpenShort(v.id)
                                    : onSelectVideo(v)
                                }
                                className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#18181D] p-2.5 text-left hover:border-white/20"
                              >
                                {v.format === 'short' ? (
                                  <Clapperboard className="h-4 w-4 shrink-0 text-[#F472B6]" />
                                ) : (
                                  <Film className="h-4 w-4 shrink-0 text-zinc-400" />
                                )}
                                <span className="text-xs font-medium text-white truncate">
                                  {v.title}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}

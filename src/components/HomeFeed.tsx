import { useState } from 'react';
import {
  Clapperboard,
  Edit3,
  Film,
  Play,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type {
  ChannelConfig,
  CommentItem,
  PostItem,
  VideoItem,
  VisitorProfile,
} from '../types';
import {
  formatDuration,
  formatRelativeDate,
  resolveVideoPosterUrl,
} from '../utils/format';
import { FeatureUpdatingBanner } from './FeatureUpdatingBanner';
import { HypeButton } from './HypeButton';
import { PostCard } from './PostCard';

const DEFAULT_LOGO = '/assets/aistudio/file_0000000040408211a51f30994010868e_d1aaa090.png';

interface HomeFeedProps {
  channel: ChannelConfig;
  videos: VideoItem[];
  posts: PostItem[];
  comments: CommentItem[];
  visitorProfile: VisitorProfile;
  hypedVideoIds: string[];
  hypedPostIds: string[];
  votedPolls: Record<string, string>;
  isOwnerUnlocked: boolean;
  ownerToken: string | null;
  onSelectVideo: (video: VideoItem) => void;
  onOpenShortsTab: (shortId?: string) => void;
  onToggleVideoHype: (videoId: string) => void;
  onTogglePostHype: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onShare: (title: string) => void;
  onEditVideo: (video: VideoItem) => void;
  onDeleteVideo: (video: VideoItem) => void;
  onDeletePost: (post: PostItem) => void;
  onCommentAdded: (comment: CommentItem) => void;
  onCommentDeleted: (commentId: string) => void;
  onOpenOwnerStudio: () => void;
  onOpenChannel: () => void;
  t: TranslationStrings;
  isLoading: boolean;
}

export function HomeFeed({
  channel,
  videos,
  posts,
  comments,
  visitorProfile,
  hypedVideoIds,
  hypedPostIds,
  votedPolls,
  isOwnerUnlocked,
  ownerToken,
  onSelectVideo,
  onOpenShortsTab,
  onToggleVideoHype,
  onTogglePostHype,
  onVotePoll,
  onShare,
  onEditVideo,
  onDeleteVideo,
  onDeletePost,
  onCommentAdded,
  onCommentDeleted,
  onOpenOwnerStudio,
  onOpenChannel,
  t,
  isLoading,
}: HomeFeedProps) {
  const [filter, setFilter] = useState<'all' | 'videos' | 'shorts' | 'posts'>('all');

  const longVideos = videos.filter((v) => v.format === 'long');
  const shortVideos = videos.filter((v) => v.format === 'short');

  const isEmpty = videos.length === 0 && posts.length === 0;

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 lg:px-8 space-y-6">
      {/* Fast Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {[
          { id: 'all' as const, label: t.all },
          { id: 'videos' as const, label: t.longVideos },
          { id: 'shorts' as const, label: t.shorts },
          { id: 'posts' as const, label: t.posts },
        ].map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              filter === chip.id
                ? 'bg-white text-zinc-950'
                : 'border border-white/10 bg-[#16161B] text-zinc-300 hover:bg-white/[0.08]'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="animate-pulse overflow-hidden rounded-2xl border border-white/[0.06] bg-[#131317]"
            >
              <div className="aspect-video bg-white/[0.04]" />
              <div className="p-4 space-y-2.5">
                <div className="h-4 w-3/4 rounded bg-white/[0.06]" />
                <div className="h-3 w-1/2 rounded bg-white/[0.04]" />
              </div>
            </div>
          ))}
        </div>
      ) : isEmpty ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#121216] px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[#1A1A20]">
            <Film className="h-6 w-6 text-[#EC4899]" />
          </div>
          <h2 className="mt-4 font-display text-xl font-semibold text-white">
            {t.noVideosYet}
          </h2>
          <p className="mt-2 max-w-md text-sm text-zinc-400">
            Watch videos, shorts, and community posts here as soon as they are published.
          </p>
          {isOwnerUnlocked && (
            <button
              type="button"
              onClick={onOpenOwnerStudio}
              className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#EC4899] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#DB2777]"
            >
              <Upload className="h-4 w-4" />
              <span>{t.uploadVideo}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {/* Long Videos Grid */}
          {(filter === 'all' || filter === 'videos') && (
            channel.updatingFeatures?.videos && !isOwnerUnlocked ? (
              <FeatureUpdatingBanner featureName={t.longVideos} compact />
            ) : longVideos.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {longVideos.map((video) => {
                const isHyped = hypedVideoIds.includes(video.id);
                return (
                  <article
                    key={video.id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131317] transition-colors hover:border-white/20"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectVideo(video)}
                      className="relative aspect-video w-full overflow-hidden bg-black text-left"
                    >
                      {resolveVideoPosterUrl(video) ? (
                        <img
                          src={resolveVideoPosterUrl(video)!}
                          alt={video.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : video.videoUrl.startsWith('firestore://') ? (
                        <div className="flex h-full w-full items-center justify-center bg-[#18181D] text-zinc-500">
                          <Film className="h-9 w-9" />
                        </div>
                      ) : (
                        <video
                          src={`${video.videoUrl}#t=0.5`}
                          preload="metadata"
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover:opacity-100">
                        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EC4899] text-white shadow-lg">
                          <Play className="ml-0.5 h-5 w-5 fill-current" />
                        </span>
                      </div>
                      {video.durationSeconds > 0 && (
                        <span className="absolute bottom-2 right-2 rounded bg-black/85 px-1.5 py-0.5 font-mono text-xs text-white tabular-nums">
                          {formatDuration(video.durationSeconds)}
                        </span>
                      )}
                    </button>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={onOpenChannel}
                          aria-label={`Open ${channel.name} channel`}
                          className="mt-0.5 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899]"
                        >
                          <img
                            src={channel.logoUrl || DEFAULT_LOGO}
                            alt={channel.name}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 rounded-full object-cover border border-white/10"
                          />
                        </button>
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => onSelectVideo(video)}
                            className="text-left"
                          >
                            <h3 className="font-display text-sm font-semibold leading-snug text-white line-clamp-2 group-hover:text-[#F472B6] transition-colors">
                              {video.title}
                            </h3>
                          </button>
                          <p className="mt-1 text-xs text-zinc-400">
                            <button
                              type="button"
                              onClick={onOpenChannel}
                              className="hover:text-white hover:underline"
                            >
                              {channel.name}
                            </button>{' '}
                            · {formatRelativeDate(video.createdAt)}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5">
                        <div className="flex items-center gap-1.5">
                          <HypeButton
                            isHyped={isHyped}
                            onToggle={() => onToggleVideoHype(video.id)}
                            hypeLabel={t.hype}
                            hypedLabel={t.hyped}
                            variant="compact"
                          />
                          <button
                            type="button"
                            onClick={() => onShare(video.title)}
                            aria-label="Share video"
                            className="inline-flex h-8 items-center gap-1 rounded-full bg-white/[0.05] px-2.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.1]"
                          >
                            <Share2 className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {isOwnerUnlocked && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditVideo(video)}
                              aria-label="Edit video"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteVideo(video)}
                              aria-label="Delete video"
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-red-500/15 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            ) : null
          )}

          {/* Shorts Shelf */}
          {(filter === 'all' || filter === 'shorts') && (
            channel.updatingFeatures?.shorts && !isOwnerUnlocked ? (
              <FeatureUpdatingBanner featureName={t.shorts} compact />
            ) : shortVideos.length > 0 ? (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clapperboard className="h-5 w-5 text-[#EC4899]" />
                  <h2 className="font-display text-lg font-bold text-white">
                    {t.shorts}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenShortsTab()}
                  className="text-xs font-semibold text-[#F472B6] hover:underline"
                >
                  Watch All
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {shortVideos.map((short) => (
                  <article
                    key={short.id}
                    className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#131317]"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenShortsTab(short.id)}
                      className="relative aspect-[9/16] w-full overflow-hidden bg-black text-left"
                    >
                      {resolveVideoPosterUrl(short) ? (
                        <img
                          src={resolveVideoPosterUrl(short)!}
                          alt={short.title}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      ) : short.videoUrl.startsWith('firestore://') ? (
                        <div className="flex h-full w-full items-center justify-center bg-[#18181D] text-zinc-500">
                          <Clapperboard className="h-8 w-8" />
                        </div>
                      ) : (
                        <video
                          src={`${short.videoUrl}#t=0.5`}
                          preload="metadata"
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-3">
                        <h3 className="font-display text-xs font-semibold leading-snug text-white line-clamp-2 sm:text-sm">
                          {short.title}
                        </h3>
                      </div>
                    </button>

                    {isOwnerUnlocked && (
                      <div className="absolute right-2 top-2 flex gap-1 rounded-lg bg-black/75 p-1">
                        <button
                          type="button"
                          onClick={() => onEditVideo(short)}
                          aria-label="Edit short"
                          className="flex h-7 w-7 items-center justify-center rounded text-zinc-300 hover:text-white"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteVideo(short)}
                          aria-label="Delete short"
                          className="flex h-7 w-7 items-center justify-center rounded text-zinc-300 hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </section>
            ) : null
          )}

          {/* Community Posts Feed */}
          {(filter === 'all' || filter === 'posts') && (
            channel.updatingFeatures?.posts && !isOwnerUnlocked ? (
              <FeatureUpdatingBanner featureName={t.posts} compact />
            ) : posts.length > 0 ? (
            <section className="space-y-4">
              <h2 className="font-display text-lg font-bold text-white">
                {t.posts}
              </h2>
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
                    onOpenChannel={onOpenChannel}
                    t={t}
                  />
                ))}
              </div>
            </section>
            ) : null
          )}
        </div>
      )}
    </div>
  );
}

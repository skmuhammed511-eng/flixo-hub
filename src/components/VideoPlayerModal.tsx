import { useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Share2,
  X,
} from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type {
  ChannelConfig,
  CommentItem,
  VideoItem,
  VisitorProfile,
} from '../types';
import { formatRelativeDate, formatSupporterCount } from '../utils/format';
import { CloudVideo } from './CloudVideo';
import { CommentsDrawer } from './CommentsDrawer';
import { FeatureUpdatingBanner } from './FeatureUpdatingBanner';
import { HypeButton } from './HypeButton';
import { SupportButton } from './SupportButton';

const DEFAULT_LOGO = '/assets/aistudio/file_0000000040408211a51f30994010868e_d1aaa090.png';

interface VideoPlayerModalProps {
  video: VideoItem | null;
  queue: VideoItem[];
  autoplayNext: boolean;
  channel: ChannelConfig;
  isSupported: boolean;
  isSupportPending: boolean;
  isHyped: boolean;
  comments: CommentItem[];
  visitorProfile: VisitorProfile;
  isOwnerUnlocked: boolean;
  ownerToken: string | null;
  onToggleSupport: () => void;
  onToggleHype: (videoId: string) => void;
  onShare: (title: string) => void;
  onSelectVideo: (video: VideoItem) => void;
  onCommentAdded: (comment: CommentItem) => void;
  onCommentDeleted: (commentId: string) => void;
  onOpenChannel: () => void;
  onClose: () => void;
  t: TranslationStrings;
}

export function VideoPlayerModal({
  video,
  queue,
  autoplayNext,
  channel,
  isSupported,
  isSupportPending,
  isHyped,
  comments,
  visitorProfile,
  isOwnerUnlocked,
  ownerToken,
  onToggleSupport,
  onToggleHype,
  onShare,
  onSelectVideo,
  onCommentAdded,
  onCommentDeleted,
  onOpenChannel,
  onClose,
  t,
}: VideoPlayerModalProps) {
  useEffect(() => {
    if (!video) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [video, onClose]);

  if (!video) return null;

  const isShort = video.format === 'short';
  const currentIdx = queue.findIndex((item) => item.id === video.id);
  const prevVideo = currentIdx > 0 ? queue[currentIdx - 1] : null;
  const nextVideo =
    currentIdx !== -1 && currentIdx < queue.length - 1
      ? queue[currentIdx + 1]
      : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={video.title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-2 backdrop-blur-md sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111115] shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close player"
          className="absolute right-3 top-3 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/75 text-zinc-200 transition-colors hover:bg-black hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Scrollable Inner Content */}
        <div className="flex-1 overflow-y-auto">
          {/* Video Stage */}
          <div className="relative flex w-full items-center justify-center bg-black">
            <CloudVideo
              key={video.id}
              source={video.videoUrl}
              mimeType={video.mimeType}
              poster={video.thumbnailUrl || undefined}
              controls
              autoPlay
              playsInline
              onEnded={() => {
                if (autoplayNext && nextVideo) {
                  onSelectVideo(nextVideo);
                }
              }}
              className={
                isShort
                  ? 'aspect-[9/16] max-h-[58vh] w-auto object-contain'
                  : 'aspect-video max-h-[60vh] w-full object-contain'
              }
            />
          </div>

          <div className="p-4 sm:p-6 space-y-5">
            {/* Title & Sequential Controls */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-bold text-white sm:text-xl [text-wrap:balance]">
                  {video.title}
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  {formatRelativeDate(video.createdAt)}
                </p>
              </div>

              {(prevVideo || nextVideo) && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!prevVideo}
                    onClick={() => prevVideo && onSelectVideo(prevVideo)}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-3 text-xs font-medium text-zinc-200 hover:bg-white/[0.1] disabled:opacity-35"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    <span>Prev</span>
                  </button>
                  <button
                    type="button"
                    disabled={!nextVideo}
                    onClick={() => nextVideo && onSelectVideo(nextVideo)}
                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-3 text-xs font-medium text-zinc-200 hover:bg-white/[0.1] disabled:opacity-35"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Channel Strip + Pink SUPPORT + Hype + Share */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/[0.08] py-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChannel();
                  }}
                  className="flex items-center gap-3 min-w-0 text-left group"
                >
                  <img
                    src={channel.logoUrl || DEFAULT_LOGO}
                    alt={channel.name}
                    referrerPolicy="no-referrer"
                    className="h-10 w-10 shrink-0 rounded-full object-cover border border-white/15"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-white truncate group-hover:underline">
                      {channel.name}
                    </p>
                    <p className="text-xs text-zinc-400 tabular-nums">
                      {formatSupporterCount(channel.supporterCount)} {t.supporters}
                    </p>
                  </div>
                </button>
                <div className="ml-2">
                  <SupportButton
                    isSupported={isSupported}
                    isPending={isSupportPending}
                    onToggle={onToggleSupport}
                    t={t}
                    size="sm"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <HypeButton
                  isHyped={isHyped}
                  onToggle={() => onToggleHype(video.id)}
                  hypeLabel={t.hype}
                  hypedLabel={t.hyped}
                  variant="pill"
                />

                <button
                  type="button"
                  onClick={() => onShare(video.title)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white/[0.06] px-4 py-1.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-white/[0.12]"
                >
                  <Share2 className="h-4 w-4" />
                  <span>{t.share}</span>
                </button>
              </div>
            </div>

            {video.description && (
              <div className="rounded-xl border border-white/[0.06] bg-[#16161B] p-4">
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">
                  {video.description}
                </p>
              </div>
            )}

            {/* Up Next Strip */}
            {nextVideo && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#16161B] px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#F472B6]">
                    Up Next
                  </p>
                  <p className="text-sm font-medium text-white truncate">
                    {nextVideo.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectVideo(nextVideo)}
                  className="shrink-0 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
                >
                  Play Now
                </button>
              </div>
            )}

            {/* Comments */}
            {channel.updatingFeatures?.comments ? (
              <FeatureUpdatingBanner featureName={t.comments} compact />
            ) : (
              <CommentsDrawer
                targetType="video"
                targetId={video.id}
                comments={comments}
                visitorProfile={visitorProfile}
                isOwnerUnlocked={isOwnerUnlocked}
                ownerToken={ownerToken}
                onCommentAdded={onCommentAdded}
                onCommentDeleted={onCommentDeleted}
                t={t}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

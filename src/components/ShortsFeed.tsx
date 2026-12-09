import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  MessageCircle,
  Share2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type {
  ChannelConfig,
  CommentItem,
  VideoItem,
  VisitorProfile,
} from '../types';
import { CloudVideo } from './CloudVideo';
import { CommentsDrawer } from './CommentsDrawer';
import { FeatureUpdatingBanner } from './FeatureUpdatingBanner';
import { HypeButton } from './HypeButton';
import { SupportButton } from './SupportButton';

const DEFAULT_LOGO = '/assets/aistudio/file_0000000040408211a51f30994010868e_d1aaa090.png';

interface ShortsFeedProps {
  shorts: VideoItem[];
  initialShortId: string | null;
  channel: ChannelConfig;
  isSupported: boolean;
  isSupportPending: boolean;
  hypedVideoIds: string[];
  comments: CommentItem[];
  visitorProfile: VisitorProfile;
  isOwnerUnlocked: boolean;
  ownerToken: string | null;
  onToggleSupport: () => void;
  onToggleHype: (videoId: string) => void;
  onRecordView: (videoId: string) => void;
  onShare: (title: string) => void;
  onCommentAdded: (comment: CommentItem) => void;
  onCommentDeleted: (commentId: string) => void;
  onOpenOwnerStudio: () => void;
  onOpenChannel: () => void;
  t: TranslationStrings;
}

export function ShortsFeed({
  shorts,
  initialShortId,
  channel,
  isSupported,
  isSupportPending,
  hypedVideoIds,
  comments,
  visitorProfile,
  isOwnerUnlocked,
  ownerToken,
  onToggleSupport,
  onToggleHype,
  onRecordView,
  onShare,
  onCommentAdded,
  onCommentDeleted,
  onOpenOwnerStudio,
  onOpenChannel,
  t,
}: ShortsFeedProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const viewedIds = useRef<Set<string>>(new Set());

  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);

  // Scroll to initial short if clicked from shelf
  useEffect(() => {
    if (!initialShortId || shorts.length === 0) return;
    const idx = shorts.findIndex((s) => s.id === initialShortId);
    if (idx !== -1) {
      setActiveIndex(idx);
      cardRefs.current[initialShortId]?.scrollIntoView({ behavior: 'auto' });
    }
  }, [initialShortId, shorts]);

  // Auto-play active visible Short when scrolling vertically
  useEffect(() => {
    const root = containerRef.current;
    if (!root || shorts.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const id = entry.target.getAttribute('data-short-id');
          if (!id) return;
          const videoEl = videoRefs.current[id];
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65) {
            const idx = shorts.findIndex((s) => s.id === id);
            if (idx !== -1) setActiveIndex(idx);
            videoEl?.play().catch(() => {});
            if (!viewedIds.current.has(id)) {
              viewedIds.current.add(id);
              onRecordView(id);
            }
          } else {
            videoEl?.pause();
          }
        });
      },
      { root, threshold: 0.65 }
    );

    shorts.forEach((short) => {
      const el = cardRefs.current[short.id];
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [shorts, onRecordView]);

  const scrollToIndex = (index: number) => {
    const clamped = Math.max(0, Math.min(shorts.length - 1, index));
    const target = shorts[clamped];
    if (target) {
      cardRefs.current[target.id]?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  if (channel.updatingFeatures?.shorts && !isOwnerUnlocked) {
    return (
      <div className="px-4 py-10">
        <FeatureUpdatingBanner featureName={t.shorts} />
      </div>
    );
  }

  if (shorts.length === 0) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-6 py-24 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-[#1A1A20]">
          <Clapperboard className="h-6 w-6 text-[#EC4899]" />
        </div>
        <h2 className="mt-4 font-display text-xl font-semibold text-white">
          {t.noShortsYet}
        </h2>
        <p className="mt-2 text-sm text-zinc-400">
          Short (9:16) vertical videos uploaded by the channel owner will appear here in a scrollable feed.
        </p>
        <button
          type="button"
          onClick={onOpenOwnerStudio}
          className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#EC4899] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#DB2777]"
        >
          <Upload className="h-4 w-4" />
          <span>{isOwnerUnlocked ? t.uploadVideo : t.ownerStudio}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-[calc(100vh-104px)] w-full overflow-hidden bg-black">
      <div
        ref={containerRef}
        className="h-full w-full snap-y snap-mandatory overflow-y-auto scroll-smooth"
      >
        {shorts.map((short) => {
          const isHyped = hypedVideoIds.includes(short.id);
          const commentCount = comments.filter(
            (c) => c.targetType === 'video' && c.targetId === short.id
          ).length;

          return (
            <div
              key={short.id}
              ref={(el) => {
                cardRefs.current[short.id] = el;
              }}
              data-short-id={short.id}
              className="relative flex h-[calc(100vh-104px)] w-full snap-start snap-always items-center justify-center bg-black px-2 py-2 sm:py-4"
            >
              <div className="relative flex h-full w-full max-w-[420px] items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-zinc-950 shadow-2xl">
                <CloudVideo
                  ref={(el) => {
                    videoRefs.current[short.id] = el;
                  }}
                  source={short.videoUrl}
                  mimeType={short.mimeType}
                  poster={short.thumbnailUrl || undefined}
                  loop
                  playsInline
                  muted={isMuted}
                  onClick={(e) => {
                    const vid = e.currentTarget;
                    if (vid.paused) {
                      vid.play().catch(() => {});
                    } else {
                      vid.pause();
                    }
                  }}
                  className="h-full w-full cursor-pointer object-cover"
                />

                {/* Top Mute Toggle */}
                <button
                  type="button"
                  onClick={() => setIsMuted((prev) => !prev)}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm hover:bg-black/80"
                >
                  {isMuted ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>

                {/* Bottom Gradient Scrim */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/95 via-black/55 to-transparent"
                />

                {/* Right Vertical Action Rail (Hype, Comment, Share) */}
                <div className="absolute bottom-20 right-3 z-10 flex flex-col items-center gap-4">
                  <HypeButton
                    isHyped={isHyped}
                    onToggle={() => onToggleHype(short.id)}
                    hypeLabel={t.hype}
                    hypedLabel={t.hyped}
                    variant="rail"
                  />

                  <button
                    type="button"
                    onClick={() => setOpenCommentsId(short.id)}
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/80">
                      <MessageCircle className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-[11px] font-semibold tabular-nums">
                      {commentCount}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onShare(short.title)}
                    className="flex flex-col items-center gap-1 text-white"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm hover:bg-black/80">
                      <Share2 className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-semibold">{t.share}</span>
                  </button>
                </div>

                {/* Bottom Info + Pink SUPPORT Button */}
                <div className="absolute inset-x-0 bottom-0 z-10 p-4 pr-16">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={onOpenChannel}
                      className="flex items-center gap-2.5 min-w-0 text-left"
                    >
                      <img
                        src={channel.logoUrl || DEFAULT_LOGO}
                        alt={channel.name}
                        referrerPolicy="no-referrer"
                        className="h-9 w-9 shrink-0 rounded-full object-cover border border-white/25"
                      />
                      <span className="font-display text-sm font-semibold text-white truncate hover:underline">
                        {channel.name}
                      </span>
                    </button>
                    <SupportButton
                      isSupported={isSupported}
                      isPending={isSupportPending}
                      onToggle={onToggleSupport}
                      t={t}
                      size="sm"
                    />
                  </div>
                  <h3 className="mt-2.5 font-display text-sm font-semibold text-white line-clamp-2">
                    {short.title}
                  </h3>
                  {short.description && (
                    <p className="mt-1 text-xs text-zinc-300 line-clamp-1">
                      {short.description}
                    </p>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Prev / Next Quick Scroll Arrows */}
      {shorts.length > 1 && (
        <div className="hidden md:flex fixed right-6 top-1/2 z-20 -translate-y-1/2 flex-col gap-2">
          <button
            type="button"
            disabled={activeIndex <= 0}
            onClick={() => scrollToIndex(activeIndex - 1)}
            aria-label="Previous short"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#16161B]/90 text-white transition-colors hover:bg-[#23232B] disabled:opacity-35"
          >
            <ChevronUp className="h-5 w-5" />
          </button>
          <button
            type="button"
            disabled={activeIndex >= shorts.length - 1}
            onClick={() => scrollToIndex(activeIndex + 1)}
            aria-label="Next short"
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#16161B]/90 text-white transition-colors hover:bg-[#23232B] disabled:opacity-35"
          >
            <ChevronDown className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Comments Sheet for Active Short */}
      {openCommentsId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.comments}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setOpenCommentsId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[75vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-white/10 bg-[#121216] p-5 sm:rounded-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-white">
                {t.comments}
              </h3>
              <button
                type="button"
                onClick={() => setOpenCommentsId(null)}
                aria-label="Close comments"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {channel.updatingFeatures?.comments ? (
              <FeatureUpdatingBanner featureName={t.comments} compact />
            ) : (
              <CommentsDrawer
                targetType="video"
                targetId={openCommentsId}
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
      )}
    </div>
  );
}

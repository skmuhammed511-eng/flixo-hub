import { useState } from 'react';
import {
  CheckCircle2,
  MessageCircle,
  Share2,
  Trash2,
} from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type {
  ChannelConfig,
  CommentItem,
  PostItem,
  VisitorProfile,
} from '../types';
import { formatCompactNumber, formatRelativeDate } from '../utils/format';
import { CommentsDrawer } from './CommentsDrawer';
import { FeatureUpdatingBanner } from './FeatureUpdatingBanner';
import { HypeButton } from './HypeButton';

const DEFAULT_LOGO = '/assets/aistudio/file_0000000040408211a51f30994010868e_d1aaa090.png';

interface PostCardProps {
  post: PostItem;
  channel: ChannelConfig;
  isHyped: boolean;
  votedOptionId: string | null;
  comments: CommentItem[];
  visitorProfile: VisitorProfile;
  isOwnerUnlocked: boolean;
  ownerToken: string | null;
  onToggleHype: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onShare: (title: string) => void;
  onDeletePost: (post: PostItem) => void;
  onCommentAdded: (comment: CommentItem) => void;
  onCommentDeleted: (commentId: string) => void;
  onOpenChannel?: () => void;
  t: TranslationStrings;
}

export function PostCard({
  post,
  channel,
  isHyped,
  votedOptionId,
  comments,
  visitorProfile,
  isOwnerUnlocked,
  ownerToken,
  onToggleHype,
  onVotePoll,
  onShare,
  onDeletePost,
  onCommentAdded,
  onCommentDeleted,
  onOpenChannel,
  t,
}: PostCardProps) {
  const [showComments, setShowComments] = useState(false);

  const postCommentCount = comments.filter(
    (c) => c.targetType === 'post' && c.targetId === post.id
  ).length;

  const totalVotes = post.pollOptions.reduce((sum, opt) => sum + opt.votes, 0);

  return (
    <article className="rounded-2xl border border-white/[0.08] bg-[#131317] p-4 sm:p-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenChannel}
          className="flex items-center gap-3 min-w-0 text-left group"
        >
          <img
            src={channel.logoUrl || DEFAULT_LOGO}
            alt={channel.name}
            referrerPolicy="no-referrer"
            className="h-9 w-9 shrink-0 rounded-full object-cover border border-white/10"
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold text-white truncate group-hover:underline">
              {channel.name}
            </p>
            <p className="text-xs text-zinc-400">
              {formatRelativeDate(post.createdAt)}
            </p>
          </div>
        </button>

        {isOwnerUnlocked && (
          <button
            type="button"
            onClick={() => onDeletePost(post)}
            aria-label="Delete post"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-red-500/15 hover:text-red-400"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Text */}
      {post.text && (
        <p className="mt-3.5 whitespace-pre-wrap text-sm leading-relaxed text-zinc-100 sm:text-[15px]">
          {post.text}
        </p>
      )}

      {/* Photo: Long (16:9) or Square (1:1) */}
      {post.imageUrl && (
        <div
          className={`mt-3.5 overflow-hidden rounded-xl border border-white/[0.06] bg-black ${
            post.type === 'photo_square'
              ? 'mx-auto max-w-md aspect-square'
              : 'w-full aspect-video'
          }`}
        >
          <img
            src={post.imageUrl}
            alt={post.text || 'Channel post photo'}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
          />
        </div>
      )}

      {/* Interactive Poll */}
      {post.type === 'poll' && post.pollOptions.length > 0 && (
        <div className="mt-4 space-y-2">
          {post.pollOptions.map((option) => {
            const pct =
              totalVotes > 0 ? Math.round((option.votes / totalVotes) * 100) : 0;
            const isSelected = votedOptionId === option.id;
            const hasVoted = Boolean(votedOptionId);

            return (
              <button
                key={option.id}
                type="button"
                disabled={hasVoted}
                onClick={() => onVotePoll(post.id, option.id)}
                className={`relative w-full overflow-hidden rounded-xl border px-4 py-2.5 text-left transition-colors ${
                  isSelected
                    ? 'border-[#EC4899] bg-[#EC4899]/10'
                    : 'border-white/10 bg-[#1A1A20] hover:border-white/25'
                } disabled:cursor-default`}
              >
                {hasVoted && (
                  <div
                    aria-hidden="true"
                    className={`absolute inset-y-0 left-0 transition-all duration-300 ${
                      isSelected ? 'bg-[#EC4899]/25' : 'bg-white/[0.06]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                )}
                <div className="relative flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-sm font-medium text-white">
                    {isSelected && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F472B6]" />
                    )}
                    <span>{option.text}</span>
                  </span>
                  {hasVoted && (
                    <span className="font-mono text-xs font-semibold text-zinc-200 tabular-nums">
                      {pct}%
                    </span>
                  )}
                </div>
              </button>
            );
          })}
          <p className="pt-1 text-xs text-zinc-400 tabular-nums">
            {formatCompactNumber(totalVotes)} {t.votes}
          </p>
        </div>
      )}

      {/* Actions: Hype, Comments, Share */}
      <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-3">
        <HypeButton
          isHyped={isHyped}
          onToggle={() => onToggleHype(post.id)}
          hypeLabel={t.hype}
          hypedLabel={t.hyped}
          variant="compact"
        />

        <button
          type="button"
          onClick={() => setShowComments((prev) => !prev)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white/[0.05] px-3.5 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:bg-white/[0.1] hover:text-white"
        >
          <MessageCircle className="h-4 w-4" />
          <span>{t.comments}</span>
          <span className="font-mono tabular-nums">{postCommentCount}</span>
        </button>

        <button
          type="button"
          onClick={() => onShare(post.text || `${channel.name} Post`)}
          className="ml-auto inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-white/[0.05] px-3.5 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:bg-white/[0.1] hover:text-white"
        >
          <Share2 className="h-4 w-4" />
          <span>{t.share}</span>
        </button>
      </div>

      {showComments && (
        <div className="mt-4 border-t border-white/[0.06] pt-4">
          {channel.updatingFeatures?.comments ? (
            <FeatureUpdatingBanner featureName={t.comments} compact />
          ) : (
            <CommentsDrawer
              targetType="post"
              targetId={post.id}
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
      )}
    </article>
  );
}

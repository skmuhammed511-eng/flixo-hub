import React, { useState } from 'react';
import { Send, Trash2, User } from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type { CommentItem, VisitorProfile } from '../types';
import { formatRelativeDate } from '../utils/format';
import { addCommentRecord, deleteCommentRecord } from '../services/flixoStore';

interface CommentsDrawerProps {
  targetType: 'video' | 'post';
  targetId: string;
  comments: CommentItem[];
  visitorProfile: VisitorProfile;
  isOwnerUnlocked: boolean;
  onCommentAdded: (comment: CommentItem) => void;
  onCommentDeleted: (commentId: string) => void;
  ownerToken: string | null;
  t: TranslationStrings;
}

export function CommentsDrawer({
  targetType,
  targetId,
  comments,
  visitorProfile,
  isOwnerUnlocked,
  onCommentAdded,
  onCommentDeleted,
  ownerToken,
  t,
}: CommentsDrawerProps) {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const itemComments = comments.filter(
    (c) => c.targetType === targetType && c.targetId === targetId
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      const created = await addCommentRecord({
        targetType,
        targetId,
        text: trimmed,
        authorName:
          visitorProfile.displayName.trim() ||
          visitorProfile.channelName.trim() ||
          'Viewer',
        authorAvatar: visitorProfile.avatarDataUrl,
      });
      onCommentAdded(created);
      setText('');
    } catch {
      // Non-fatal network interruption
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (!isOwnerUnlocked) return;
    try {
      await deleteCommentRecord(commentId);
      onCommentDeleted(commentId);
    } catch {
      // Non-fatal network interruption
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-display text-sm font-semibold text-white">
          {t.comments} ({itemComments.length})
        </h3>
      </div>

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        {visitorProfile.avatarDataUrl ? (
          <img
            src={visitorProfile.avatarDataUrl}
            alt="Your avatar"
            className="h-8 w-8 shrink-0 rounded-full object-cover border border-white/15"
          />
        ) : (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-zinc-400">
            <User className="h-4 w-4" />
          </div>
        )}
        <input
          type="text"
          maxLength={600}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t.addComment}
          className="flex-1 rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#EC4899] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!text.trim() || submitting}
          aria-label={t.postComment}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#EC4899] text-white transition-colors hover:bg-[#DB2777] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>

      {itemComments.length === 0 ? (
        <p className="text-xs text-zinc-500">{t.noComments}</p>
      ) : (
        <div className="space-y-3">
          {itemComments.map((comment) => (
            <div
              key={comment.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#16161B] p-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {comment.authorAvatar ? (
                  <img
                    src={comment.authorAvatar}
                    alt={comment.authorName}
                    className="h-7 w-7 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-zinc-400">
                    <User className="h-3.5 w-3.5" />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-white truncate">
                      {comment.authorName}
                    </span>
                    <span className="text-zinc-500">
                      {formatRelativeDate(comment.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-zinc-200 break-words">
                    {comment.text}
                  </p>
                </div>
              </div>

              {isOwnerUnlocked && (
                <button
                  type="button"
                  onClick={() => handleDelete(comment.id)}
                  aria-label="Delete comment"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-red-500/15 hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

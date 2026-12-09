import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Film,
  History,
  ImagePlus,
  KeyRound,
  Lock,
  Play,
  Plus,
  Search,
  User,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import type { TranslationStrings } from '../i18n/translations';
import type { ChannelConfig, PublicProfile, VideoItem, VisitorProfile } from '../types';
import {
  formatCompactNumber,
  formatDuration,
  formatRelativeDate,
} from '../utils/format';
import { FeatureUpdatingBanner } from './FeatureUpdatingBanner';

type ProfileSectionTab = 'history' | 'friends' | 'discover';

interface ProfilePageProps {
  channel?: ChannelConfig;
  profile: VisitorProfile;
  profiles: PublicProfile[];
  friendedProfileIds: string[];
  watchedVideos: VideoItem[];
  onSaveProfile: (profile: VisitorProfile) => Promise<void>;
  onToggleFriend: (profileId: string) => void;
  onSelectVideo: (video: VideoItem) => void;
  onOpenShort: (shortId: string) => void;
  isOwnerUnlocked: boolean;
  onOpenOwnerStudio: () => void;
  t: TranslationStrings;
}

export function ProfilePage({
  channel,
  profile,
  profiles,
  friendedProfileIds,
  watchedVideos,
  onSaveProfile,
  onToggleFriend,
  onSelectVideo,
  onOpenShort,
  isOwnerUnlocked,
  onOpenOwnerStudio,
  t,
}: ProfilePageProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [sectionTab, setSectionTab] = useState<ProfileSectionTab>('history');
  const [draft, setDraft] = useState<VisitorProfile>(profile);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [profileQuery, setProfileQuery] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 256;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        setDraft((prev) => ({ ...prev, avatarDataUrl: compressed }));
      };
      if (typeof reader.result === 'string') {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError('');
    if (!draft.displayName.trim() && !draft.channelName.trim()) {
      setSaveError('Please enter a profile name or channel name.');
      return;
    }
    setSaving(true);
    try {
      await onSaveProfile(draft);
      setIsEditing(false);
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save profile.');
    } finally {
      setSaving(false);
    }
  };

  const friendedProfiles = profiles.filter((p) =>
    friendedProfileIds.includes(p.id)
  );
  const myServerProfile = profile.id
    ? profiles.find((p) => p.id === profile.id)
    : undefined;

  const q = profileQuery.trim().toLowerCase();
  const visibleProfiles = q
    ? profiles.filter(
        (p) =>
          p.displayName.toLowerCase().includes(q) ||
          p.channelName.toLowerCase().includes(q)
      )
    : profiles;

  const hasSavedProfile = Boolean(
    profile.displayName.trim() || profile.channelName.trim()
  );

  const isProfileUpdating = Boolean(channel?.updatingFeatures?.profile && !isOwnerUnlocked);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 space-y-6">
      {isProfileUpdating ? (
        <FeatureUpdatingBanner featureName={t.profileTitle} />
      ) : (
        <>
          {/* Profile Overview or Editor */}
          {!isEditing ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#131317] p-5 sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4 min-w-0">
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt={profile.displayName || 'Profile'}
                  className="h-20 w-20 shrink-0 rounded-full object-cover border-2 border-[#EC4899]/50"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#1B1B22] text-zinc-400">
                  <User className="h-9 w-9" />
                </div>
              )}

              <div className="min-w-0">
                <h1 className="font-display text-xl font-bold text-white truncate">
                  {profile.displayName.trim() || 'Guest Viewer'}
                </h1>
                {profile.channelName.trim() ? (
                  <p className="text-sm text-[#F472B6] truncate">
                    @{profile.channelName.trim()}
                  </p>
                ) : (
                  <p className="text-xs text-zinc-400">
                    Tap Edit Profile to set your name, photo & code
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-400 tabular-nums">
                  <span>
                    <strong className="text-white">
                      {formatCompactNumber(
                        myServerProfile?.friendCount ?? friendedProfiles.length
                      )}
                    </strong>{' '}
                    {t.friends}
                  </span>
                  <span>·</span>
                  <span>
                    <strong className="text-white">
                      {watchedVideos.length}
                    </strong>{' '}
                    Watched
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDraft(profile);
                  setSaveError('');
                  setIsEditing(true);
                }}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-zinc-200"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>{hasSavedProfile ? 'Edit Profile' : 'Create Profile'}</span>
              </button>

              <button
                type="button"
                onClick={() => setSectionTab('friends')}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
                  sectionTab === 'friends'
                    ? 'border-[#EC4899] bg-[#EC4899]/15 text-white'
                    : 'border-white/15 bg-white/[0.05] text-zinc-200 hover:bg-white/[0.1]'
                }`}
              >
                <Users className="h-3.5 w-3.5 text-[#F472B6]" />
                <span>Friend List ({friendedProfiles.length})</span>
              </button>
            </div>
          </div>

          {savedNotice && (
            <p className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Profile updated. Others can now find and Friend your profile.</span>
            </p>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-white/[0.08] bg-[#131317] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-bold text-white">
                {t.profileTitle}
              </h1>
              <p className="mt-1 text-xs text-zinc-400">{t.profileSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setDraft(profile);
                setSaveError('');
                setIsEditing(false);
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-white/[0.1]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="flex items-center gap-4">
              {draft.avatarDataUrl ? (
                <img
                  src={draft.avatarDataUrl}
                  alt="Profile photo"
                  className="h-18 w-18 shrink-0 rounded-full object-cover border border-white/15"
                />
              ) : (
                <div className="flex h-18 w-18 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#1B1B22] text-zinc-400">
                  <User className="h-8 w-8" />
                </div>
              )}

              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.12]"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>Choose Photo from Gallery</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-display-name"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Profile Name
                </label>
                <input
                  id="profile-display-name"
                  type="text"
                  maxLength={50}
                  value={draft.displayName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, displayName: e.target.value }))
                  }
                  placeholder="Your name"
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-channel-name"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Your Channel Name
                </label>
                <input
                  id="profile-channel-name"
                  type="text"
                  maxLength={50}
                  value={draft.channelName}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, channelName: e.target.value }))
                  }
                  placeholder="Channel handle or name"
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-mobile"
                className="block text-xs font-medium text-zinc-300"
              >
                Mobile Number (Optional)
              </label>
              <input
                id="profile-mobile"
                type="tel"
                maxLength={24}
                value={draft.mobileNumber}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, mobileNumber: e.target.value }))
                }
                placeholder="e.g. +8801XXXXXXXXX"
                className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="profile-pin-code"
                  className="block text-xs font-medium text-zinc-300"
                >
                  PIN Code (Numeric)
                </label>
                <input
                  id="profile-pin-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={16}
                  value={draft.pinCode}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, pinCode: e.target.value }))
                  }
                  placeholder="Personal PIN code"
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="profile-text-code"
                  className="block text-xs font-medium text-zinc-300"
                >
                  Text Code (Optional)
                </label>
                <input
                  id="profile-text-code"
                  type="text"
                  maxLength={32}
                  value={draft.textCode}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, textCode: e.target.value }))
                  }
                  placeholder="Personal text code"
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#EC4899] focus:outline-none"
                />
              </div>
            </div>

            {saveError && (
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                {saveError}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#EC4899] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#DB2777] disabled:opacity-60"
            >
              {saving ? 'Saving...' : t.saveProfile}
            </button>
          </form>
        </div>
      )}

      {/* Watched Videos, Friend List & Find Profiles */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#131317] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/[0.08] bg-[#18181D] p-1">
          {[
            {
              id: 'history' as const,
              label: `Watched (${watchedVideos.length})`,
              icon: History,
            },
            {
              id: 'friends' as const,
              label: `Friend List (${friendedProfiles.length})`,
              icon: UserCheck,
            },
            {
              id: 'discover' as const,
              label: `${t.profiles} (${profiles.length})`,
              icon: Users,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionTab(tab.id)}
                className={`flex flex-1 min-w-[110px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                  sectionTab === tab.id
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Watched Videos History */}
        {sectionTab === 'history' && (
          <div>
            {watchedVideos.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <Clock className="mx-auto h-7 w-7 text-zinc-500" />
                <p className="text-sm font-medium text-zinc-300">
                  No watched videos yet
                </p>
                <p className="text-xs text-zinc-500">
                  Videos and Shorts you watch will appear here for easy replay.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {watchedVideos.map((video) => (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() =>
                      video.format === 'short'
                        ? onOpenShort(video.id)
                        : onSelectVideo(video)
                    }
                    className="group flex w-full items-center gap-3.5 rounded-xl border border-white/[0.06] bg-[#17171C] p-2.5 text-left transition-colors hover:border-white/20"
                  >
                    <div className="relative h-16 w-28 shrink-0 overflow-hidden rounded-lg bg-black">
                      {video.thumbnailUrl ? (
                        <img
                          src={video.thumbnailUrl}
                          alt={video.title}
                          className="h-full w-full object-cover"
                        />
                      ) : video.videoUrl.startsWith('firestore://') ? (
                        <div className="flex h-full w-full items-center justify-center bg-[#18181D] text-zinc-500">
                          <Film className="h-6 w-6" />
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
                      <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100">
                        <Play className="h-4 w-4 fill-white text-white" />
                      </div>
                      {video.format === 'short' ? (
                        <span className="absolute bottom-1 right-1 rounded bg-[#EC4899] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                          Short
                        </span>
                      ) : (
                        video.durationSeconds > 0 && (
                          <span className="absolute bottom-1 right-1 rounded bg-black/85 px-1 py-0.5 font-mono text-[10px] text-white tabular-nums">
                            {formatDuration(video.durationSeconds)}
                          </span>
                        )
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-display text-sm font-semibold text-white line-clamp-2 group-hover:text-[#F472B6]">
                        {video.title}
                      </p>
                      <p className="mt-1 text-xs text-zinc-400">
                        {formatRelativeDate(video.createdAt)}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Friend List */}
        {sectionTab === 'friends' && (
          <div>
            {friendedProfiles.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <Users className="mx-auto h-7 w-7 text-zinc-500" />
                <p className="text-sm font-medium text-zinc-300">
                  Your Friend list is empty
                </p>
                <p className="text-xs text-zinc-500">
                  Find viewer profiles and tap Friend to add them here.
                </p>
                <button
                  type="button"
                  onClick={() => setSectionTab('discover')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#EC4899] px-4 py-2 text-xs font-semibold text-white hover:bg-[#DB2777]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Browse Profiles</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {friendedProfiles.map((prof) => (
                  <div
                    key={prof.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {prof.avatarDataUrl ? (
                        <img
                          src={prof.avatarDataUrl}
                          alt={prof.displayName}
                          className="h-10 w-10 shrink-0 rounded-full object-cover border border-white/15"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-zinc-400">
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

                    <button
                      type="button"
                      onClick={() => onToggleFriend(prof.id)}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-4 py-1.5 text-xs font-semibold text-white hover:border-red-400/50 hover:text-red-300"
                    >
                      <Check className="h-3.5 w-3.5 text-[#F472B6]" />
                      <span>{t.friended}</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Find Community Profiles */}
        {sectionTab === 'discover' && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="search"
                value={profileQuery}
                onChange={(e) => setProfileQuery(e.target.value)}
                placeholder="Search viewer profiles..."
                className="w-full rounded-xl border border-white/15 bg-[#18181D] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-zinc-500 focus:border-[#EC4899] focus:outline-none"
              />
            </div>

            {visibleProfiles.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                No profiles found yet. Create your profile above to appear here!
              </p>
            ) : (
              <div className="divide-y divide-white/[0.06]">
                {visibleProfiles.map((prof) => {
                  const isFriended = friendedProfileIds.includes(prof.id);
                  const isSelf = profile.id === prof.id;
                  return (
                    <div
                      key={prof.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {prof.avatarDataUrl ? (
                          <img
                            src={prof.avatarDataUrl}
                            alt={prof.displayName}
                            className="h-10 w-10 shrink-0 rounded-full object-cover border border-white/15"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-zinc-400">
                            <User className="h-4 w-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {prof.displayName}
                            {isSelf ? ' (You)' : ''}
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
                          className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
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
          </div>
        )}
      </div>
        </>
      )}

      {/* Channel Owner Studio Access Card */}
      <div className="rounded-2xl border border-white/[0.08] bg-[#131317] p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              {isOwnerUnlocked ? (
                <KeyRound className="h-4 w-4 text-[#F472B6]" />
              ) : (
                <Lock className="h-4 w-4 text-zinc-400" />
              )}
              <h2 className="font-display text-base font-semibold text-white">
                {t.ownerStudio}
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Channel owner only: change channel logo & name, upload Long/Short videos, and create posts.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenOwnerStudio}
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#EC4899] px-5 py-2 text-sm font-semibold text-white hover:bg-[#DB2777] whitespace-nowrap shrink-0"
          >
            {isOwnerUnlocked ? (
              <>
                <Plus className="h-4 w-4" />
                <span>Open Studio</span>
              </>
            ) : (
              <>
                <Lock className="h-4 w-4" />
                <span>Owner Sign-In</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

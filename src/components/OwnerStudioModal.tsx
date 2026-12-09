import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart2,
  CheckCircle2,
  Film,
  Image as ImageIcon,
  ImagePlus,
  KeyRound,
  Link2,
  ListVideo,
  Lock,
  LogOut,
  MessageSquarePlus,
  Plus,
  Radio,
  RotateCcw,
  Settings,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { OWNER_EMAIL, signInOwnerWithGoogle, signOutOwner } from '../firebase';
import { extractYouTubeId, getYouTubeThumbnailUrl } from '../utils/format';
import {
  createPlaylistRecord,
  createPostRecord,
  DEFAULT_UPDATING_FEATURES,
  deletePlaylistRecord,
  saveChannelBanner,
  saveChannelInfo,
  saveChannelLogo,
  saveLiveConfig,
  saveUpdatingFeatures,
  updateVideoDetails,
  uploadVideoRecord,
} from '../services/flixoStore';
import type {
  ChannelConfig,
  OwnerStatus,
  PlaylistItem,
  PostItem,
  PostType,
  UpdatingFeatures,
  VideoFormat,
  VideoItem,
} from '../types';
import { VideoThumbnailStudio } from './VideoThumbnailStudio';

const DEFAULT_LOGO = '/assets/aistudio/file_0000000040408211a51f30994010868e_d1aaa090.png';

export type StudioTab = 'upload' | 'post' | 'manage' | 'channel';

interface OwnerStudioModalProps {
  isOpen: boolean;
  initialTab: StudioTab;
  editingVideo: VideoItem | null;
  channel: ChannelConfig;
  playlists: PlaylistItem[];
  ownerStatus: OwnerStatus;
  authReady?: boolean;
  onClose: () => void;
  onLockOwner: () => void;
  onChannelUpdated: (channel: ChannelConfig) => void;
  onVideoUploaded: (video: VideoItem) => void;
  onVideoUpdated: (video: VideoItem) => void;
  onPostCreated: (post: PostItem) => void;
  onPlaylistCreated: (playlist: PlaylistItem) => void;
  onPlaylistDeleted: (playlistId: string) => void;
}

function captureVideoMetadataAndPoster(file: File): Promise<{
  durationSeconds: number;
  detectedFormat: VideoFormat;
  thumbnailBlob: Blob | null;
}> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;

    let capturedDuration = 0;
    let capturedFormat: VideoFormat = 'long';
    let settled = false;

    const cleanup = () => URL.revokeObjectURL(url);
    const finish = (thumbnailBlob: Blob | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(fallbackTimer);
      cleanup();
      resolve({
        durationSeconds: capturedDuration,
        detectedFormat: capturedFormat,
        thumbnailBlob,
      });
    };

    const fallbackTimer = window.setTimeout(() => {
      finish(null);
    }, 8000);

    video.onloadedmetadata = () => {
      capturedDuration = Number.isFinite(video.duration)
        ? Math.round(video.duration)
        : 0;
      capturedFormat = video.videoHeight > video.videoWidth ? 'short' : 'long';

      try {
        video.currentTime = capturedDuration > 1 ? 0.5 : 0;
      } catch {
        finish(null);
      }
    };

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxWidth = 720;
        const scale =
          video.videoWidth > maxWidth ? maxWidth / video.videoWidth : 1;
        canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
        canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => finish(blob), 'image/jpeg', 0.85);
      } catch {
        finish(null);
      }
    };

    video.onerror = () => {
      finish(null);
    };
  });
}

const FEATURE_CONTROLS: {
  key: keyof UpdatingFeatures;
  label: string;
  desc: string;
}[] = [
  { key: 'videos', label: 'Long Videos (ভিডিও)', desc: 'Pause Long Videos feed with Updating notice' },
  { key: 'shorts', label: 'Shorts (শর্টস)', desc: 'Pause Shorts tab & shelf with Updating notice' },
  { key: 'posts', label: 'Posts & Polls (পোস্ট)', desc: 'Pause Community Posts with Updating notice' },
  { key: 'comments', label: 'Comments (কমেন্ট)', desc: 'Pause commenting while keeping old comments safe' },
  { key: 'profile', label: 'Viewer Profiles (প্রোফাইল)', desc: 'Pause Profile creation & Friend list temporarily' },
];

export function OwnerStudioModal({
  isOpen,
  initialTab,
  editingVideo,
  channel,
  playlists,
  ownerStatus,
  authReady = true,
  onClose,
  onLockOwner,
  onChannelUpdated,
  onVideoUploaded,
  onVideoUpdated,
  onPostCreated,
  onPlaylistCreated,
  onPlaylistDeleted,
}: OwnerStudioModalProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>(initialTab);

  // Google Auth states
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Video Upload states
  const [uploadSourceMode, setUploadSourceMode] = useState<'gallery' | 'link'>('gallery');
  const [externalVideoUrl, setExternalVideoUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoObjectUrl, setVideoObjectUrl] = useState<string | null>(null);
  const [thumbnailBlob, setThumbnailBlob] = useState<Blob | null>(null);
  const [thumbnailPreview, setThumbnailPreview] = useState<string | null>(null);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDescription, setVideoDescription] = useState('');
  const [videoFormat, setVideoFormat] = useState<VideoFormat>('long');
  const [videoPlaylistId, setVideoPlaylistId] = useState<string>('');
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');

  // Post states
  const [postType, setPostType] = useState<PostType>('text');
  const [postText, setPostText] = useState('');
  const [postImageFile, setPostImageFile] = useState<File | null>(null);
  const [postImagePreview, setPostImagePreview] = useState<string | null>(null);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [postLoading, setPostLoading] = useState(false);
  const [postError, setPostError] = useState('');
  const [postSuccess, setPostSuccess] = useState('');

  // Playlist & Live states
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');
  const [liveEnabled, setLiveEnabled] = useState(channel.live.isLive);
  const [liveTitle, setLiveTitle] = useState(channel.live.title);
  const [liveDesc, setLiveDesc] = useState(channel.live.description);
  const [liveUrl, setLiveUrl] = useState(channel.live.streamUrl);
  const [manageMessage, setManageMessage] = useState('');

  // Channel Settings states
  const [channelName, setChannelName] = useState(channel.name);
  const [channelBio, setChannelBio] = useState(channel.bio);
  const [channelNotice, setChannelNotice] = useState('');
  const [channelError, setChannelError] = useState('');
  const [savingChannel, setSavingChannel] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [savingFeatureKey, setSavingFeatureKey] = useState<string | null>(null);

  const videoInputRef = useRef<HTMLInputElement>(null);
  const postImageInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, isOpen]);

  useEffect(() => {
    setChannelName(channel.name);
    setChannelBio(channel.bio);
    setLiveEnabled(channel.live.isLive);
    setLiveTitle(channel.live.title);
    setLiveDesc(channel.live.description);
    setLiveUrl(channel.live.streamUrl);
  }, [channel]);

  useEffect(() => {
    if (editingVideo) {
      setActiveTab('upload');
      setVideoTitle(editingVideo.title);
      setVideoDescription(editingVideo.description);
      setVideoFormat(editingVideo.format);
      setVideoPlaylistId(editingVideo.playlistId || '');
      setDurationSeconds(editingVideo.durationSeconds);
      setVideoFile(null);
      setVideoObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setThumbnailBlob(null);
      setThumbnailPreview(editingVideo.thumbnailUrl);
      setExternalVideoUrl('');
      setUploadError('');
      setUploadSuccess('');
    } else {
      setVideoTitle('');
      setVideoDescription('');
      setVideoFormat('long');
      setVideoPlaylistId('');
      setVideoFile(null);
      setExternalVideoUrl('');
      setUploadSourceMode('gallery');
      setVideoObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setThumbnailBlob(null);
      setThumbnailPreview(null);
      setDurationSeconds(0);
    }
  }, [editingVideo, isOpen]);

  useEffect(() => {
    return () => {
      if (videoObjectUrl) {
        URL.revokeObjectURL(videoObjectUrl);
      }
    };
  }, [videoObjectUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isUnlocked = ownerStatus.isAuthenticated;

  const handleGoogleOwnerSignIn = async (forceSwitch = false) => {
    setAuthError('');
    setAuthLoading(true);
    try {
      if (ownerStatus.email && ownerStatus.email.toLowerCase() !== OWNER_EMAIL.toLowerCase()) {
        await signOutOwner();
      }
      const cred = await signInOwnerWithGoogle(forceSwitch);
      const email = cred.user.email || '';
      if (email.toLowerCase() !== OWNER_EMAIL.toLowerCase() || !cred.user.emailVerified) {
        await signOutOwner();
        setAuthError(
          `Signed in as ${email || 'unknown account'}. Only ${OWNER_EMAIL} can manage this channel.`
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Sign-in popup was closed. Please try again.');
      } else if (msg.includes('popup-blocked')) {
        setAuthError('Popup blocked by browser. Please allow popups for this site and try again.');
      } else {
        setAuthError('Could not complete Google Sign-In. Please try again.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVideoFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadSuccess('');
    setVideoFile(file);

    const nextObjectUrl = URL.createObjectURL(file);
    setVideoObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextObjectUrl;
    });

    if (!videoTitle.trim()) {
      const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      setVideoTitle(cleanName.slice(0, 120));
    }

    const meta = await captureVideoMetadataAndPoster(file);
    setDurationSeconds(meta.durationSeconds);
    setVideoFormat(meta.detectedFormat);
    setThumbnailBlob((current) => current || meta.thumbnailBlob);
  };

  const handleVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) return;
    setUploadError('');
    setUploadSuccess('');

    if (!videoTitle.trim()) {
      setUploadError('Please enter a video title.');
      return;
    }

    if (editingVideo) {
      try {
        setUploadProgress(50);
        const updated = await updateVideoDetails(editingVideo, {
          title: videoTitle.trim(),
          description: videoDescription.trim(),
          format: videoFormat,
          playlistId: videoPlaylistId || null,
          thumbnailBlob,
        });
        setUploadProgress(null);
        onVideoUpdated(updated);
        onClose();
      } catch (err) {
        setUploadProgress(null);
        setUploadError(
          err instanceof Error && !err.message.startsWith('{')
            ? err.message
            : 'Could not save video changes. Please try again.'
        );
      }
      return;
    }

    if (uploadSourceMode === 'gallery' && !videoFile) {
      setUploadError('Please choose a video from your gallery first.');
      return;
    }
    if (uploadSourceMode === 'link' && !externalVideoUrl.trim()) {
      setUploadError('Please paste a YouTube or MP4 video link.');
      return;
    }

    setUploadProgress(1);
    try {
      const uploadedVideo = await uploadVideoRecord({
        videoFile: uploadSourceMode === 'gallery' ? videoFile : null,
        externalVideoUrl: uploadSourceMode === 'link' ? externalVideoUrl.trim() : undefined,
        thumbnailBlob,
        title: videoTitle.trim(),
        description: videoDescription.trim(),
        format: videoFormat,
        durationSeconds,
        playlistId: videoPlaylistId || null,
        onProgress: (pct) => setUploadProgress(pct),
      });

      onVideoUploaded(uploadedVideo);
      setVideoFile(null);
      setExternalVideoUrl('');
      setVideoObjectUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setThumbnailBlob(null);
      setThumbnailPreview(null);
      setVideoTitle('');
      setVideoDescription('');
      setDurationSeconds(0);
      setUploadProgress(null);
      setUploadSuccess('Video permanently saved & published to FLIXO HUB!');
    } catch (err) {
      setUploadProgress(null);
      const raw = err instanceof Error ? err.message : '';
      const lower = raw.toLowerCase();
      if (lower.includes('quota exceeded')) {
        setUploadError(
          'Daily free Cloud storage write limit reached for large files. Compress your 5-min video smaller (~20 MB) OR switch to "Video / YouTube Link" above to publish instantly!'
        );
      } else if (raw && !raw.startsWith('{')) {
        setUploadError(raw);
      } else {
        setUploadError(
          'Upload failed. For large 5+ min videos, try compressing the file or use "Video / YouTube Link" above.'
        );
      }
    }
  };

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) return;
    setPostError('');
    setPostSuccess('');
    setPostLoading(true);

    try {
      const created = await createPostRecord({
        type: postType,
        text: postText.trim(),
        imageFile: postImageFile,
        pollOptions,
      });

      onPostCreated(created);
      setPostText('');
      setPostImageFile(null);
      if (postImagePreview) URL.revokeObjectURL(postImagePreview);
      setPostImagePreview(null);
      setPollOptions(['', '']);
      setPostSuccess('Post permanently saved & published!');
    } catch (err) {
      setPostError(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'Could not publish post. Please try again.'
      );
    } finally {
      setPostLoading(false);
    }
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked || !newPlaylistTitle.trim()) return;
    setManageMessage('');
    try {
      const playlist = await createPlaylistRecord(
        newPlaylistTitle.trim(),
        newPlaylistDesc.trim()
      );
      onPlaylistCreated(playlist);
      setNewPlaylistTitle('');
      setNewPlaylistDesc('');
      setManageMessage('Playlist saved permanently.');
    } catch {
      setManageMessage('Could not create playlist. Please try again.');
    }
  };

  const handleDeletePlaylist = async (playlistId: string) => {
    if (!isUnlocked) return;
    try {
      await deletePlaylistRecord(playlistId);
      onPlaylistDeleted(playlistId);
    } catch {
      setManageMessage('Could not delete playlist.');
    }
  };

  const handleSaveLive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) return;
    setManageMessage('');
    try {
      const updatedChannel = await saveLiveConfig({
        isLive: liveEnabled,
        title: liveTitle.trim(),
        description: liveDesc.trim(),
        streamUrl: liveUrl.trim(),
      });
      onChannelUpdated(updatedChannel);
      setManageMessage('Live settings saved permanently.');
    } catch {
      setManageMessage('Could not update live settings.');
    }
  };

  const handleSaveChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isUnlocked) return;
    setChannelError('');
    setChannelNotice('');
    setSavingChannel(true);
    try {
      const updated = await saveChannelInfo(channelName.trim(), channelBio.trim());
      onChannelUpdated(updated);
      setChannelNotice('Channel profile saved permanently.');
    } catch {
      setChannelError('Could not save channel settings. Please try again.');
    } finally {
      setSavingChannel(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isUnlocked) return;
    setChannelError('');
    setChannelNotice('');
    setUploadingLogo(true);
    try {
      const updated = await saveChannelLogo(file);
      onChannelUpdated(updated);
      setChannelNotice('Channel logo updated permanently.');
    } catch {
      setChannelError('Could not upload logo. Please try another image.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleResetLogo = async () => {
    if (!isUnlocked) return;
    setChannelError('');
    try {
      const updated = await saveChannelLogo(null);
      onChannelUpdated(updated);
      setChannelNotice('Reset to default FLIXO HUB logo.');
    } catch {
      setChannelError('Could not reset logo.');
    }
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !isUnlocked) return;
    setChannelError('');
    setChannelNotice('');
    setUploadingBanner(true);
    try {
      const updated = await saveChannelBanner(file);
      onChannelUpdated(updated);
      setChannelNotice('Channel banner updated permanently.');
    } catch {
      setChannelError('Could not upload banner. Please try another image.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleResetBanner = async () => {
    if (!isUnlocked) return;
    setChannelError('');
    try {
      const updated = await saveChannelBanner(null);
      onChannelUpdated(updated);
      setChannelNotice('Channel banner removed.');
    } catch {
      setChannelError('Could not remove banner.');
    }
  };

  const handleToggleUpdatingFeature = async (key: keyof UpdatingFeatures) => {
    if (!isUnlocked || savingFeatureKey) return;
    setChannelError('');
    setChannelNotice('');
    setSavingFeatureKey(key);
    const currentFlags = channel.updatingFeatures || DEFAULT_UPDATING_FEATURES;
    const nextFlags: UpdatingFeatures = {
      ...currentFlags,
      [key]: !currentFlags[key],
    };
    try {
      const updated = await saveUpdatingFeatures(nextFlags);
      onChannelUpdated(updated);
      setChannelNotice(
        nextFlags[key]
          ? 'Updating mode enabled for this section (আপডেটিং চলছে)। সব ডেটা নিরাপদ আছে।'
          : 'Section is live again!'
      );
    } catch {
      setChannelError('Could not update maintenance status. Please try again.');
    } finally {
      setSavingFeatureKey(null);
    }
  };

  const currentFlags = channel.updatingFeatures || DEFAULT_UPDATING_FEATURES;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Owner Studio"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#111115] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2.5">
            {isUnlocked ? (
              <KeyRound className="h-5 w-5 text-[#F472B6]" />
            ) : (
              <Lock className="h-5 w-5 text-zinc-400" />
            )}
            <h2 className="font-display text-lg font-semibold text-white">
              {!isUnlocked
                ? 'Owner Sign-In (Google)'
                : editingVideo
                ? 'Edit Video'
                : 'Owner Studio'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close studio"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          {!isUnlocked ? (
            !authReady ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#17171C] px-5 py-10 text-center">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/20 border-t-[#EC4899]" />
                <p className="text-sm font-medium text-white">
                  Checking owner session...
                </p>
                <p className="text-xs text-zinc-400">
                  আপনার আগের Google সেশন যাচাই করা হচ্ছে, একটু অপেক্ষা করুন...
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-white/10 bg-[#17171C] p-4 space-y-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <ShieldCheck className="h-4 w-4 text-[#F472B6]" />
                    <span>Permanent Cloud Storage Connected</span>
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-300">
                    Your videos, photos, posts, logo, banner, and channel details are stored permanently in Firebase Cloud Database. Sign in once with your owner Google account (<span className="text-white font-medium">{OWNER_EMAIL}</span>) to stay unlocked on this device.
                  </p>
                  <p className="text-xs leading-relaxed text-zinc-400">
                    একবার আপনার Google অ্যাকাউন্ট দিয়ে সাইন-ইন করলে সেশন সেভ থাকবে—বারবার সাইন-ইন করতে হবে না।
                  </p>
                </div>

                {ownerStatus.email &&
                  ownerStatus.email.toLowerCase() !== OWNER_EMAIL.toLowerCase() && (
                    <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                      Signed in as {ownerStatus.email}. Only the owner account ({OWNER_EMAIL}) can unlock Owner Studio.
                    </p>
                  )}

                {authError && (
                  <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
                    {authError}
                  </p>
                )}

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleGoogleOwnerSignIn(false)}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#EC4899] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#DB2777] disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>
                    {authLoading
                      ? 'Signing in...'
                      : ownerStatus.email
                      ? 'Switch to Owner Google Account'
                      : 'Continue with Google'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleGoogleOwnerSignIn(true)}
                  className="flex min-h-[40px] w-full items-center justify-center rounded-xl border border-white/10 bg-[#18181D] px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-white/[0.06] hover:text-white disabled:opacity-60"
                >
                  Choose another Google Account
                </button>
              </div>
            )
          ) : (
            <div className="space-y-6">
              {!editingVideo && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <div className="flex flex-wrap gap-1 rounded-xl border border-white/[0.08] bg-[#18181D] p-1">
                    {[
                      { id: 'upload' as const, label: 'Video', icon: Upload },
                      { id: 'post' as const, label: 'Post', icon: MessageSquarePlus },
                      { id: 'manage' as const, label: 'Playlists & Live', icon: ListVideo },
                      { id: 'channel' as const, label: 'Channel', icon: Settings },
                    ].map((tab) => {
                      const Icon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveTab(tab.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            activeTab === tab.id
                              ? 'bg-white text-zinc-950'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{tab.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={onLockOwner}
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:bg-white/[0.06] hover:text-white"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}

              {activeTab === 'upload' && (
                <form onSubmit={handleVideoSubmit} className="space-y-4">
                  {!editingVideo && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#18181D] p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUploadSourceMode('gallery');
                            setUploadError('');
                          }}
                          className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            uploadSourceMode === 'gallery'
                              ? 'bg-[#EC4899] text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Gallery File</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUploadSourceMode('link');
                            setUploadError('');
                          }}
                          className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            uploadSourceMode === 'link'
                              ? 'bg-[#EC4899] text-white'
                              : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Link2 className="h-3.5 w-3.5" />
                          <span>Video / YouTube Link</span>
                        </button>
                      </div>

                      {uploadSourceMode === 'gallery' ? (
                        <div>
                          <input
                            ref={videoInputRef}
                            type="file"
                            accept="video/*"
                            onChange={handleVideoFileSelect}
                            className="sr-only"
                          />
                          <button
                            type="button"
                            onClick={() => videoInputRef.current?.click()}
                            className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-[#17171C] px-5 py-6 text-center hover:border-[#EC4899]/60"
                          >
                            {thumbnailPreview ? (
                              <img
                                src={thumbnailPreview}
                                alt="Video preview"
                                className="mb-2.5 h-24 w-auto rounded-lg object-cover"
                              />
                            ) : (
                              <Upload className="mb-2 h-6 w-6 text-[#F472B6]" />
                            )}
                            <span className="text-sm font-semibold text-white">
                              {videoFile
                                ? `${videoFile.name} (${(videoFile.size / (1024 * 1024)).toFixed(1)} MB)`
                                : 'Choose Video from Gallery'}
                            </span>
                            <span className="mt-1 text-xs text-zinc-400">
                              Best under ~25 MB on free cloud plan · Use "Video / YouTube Link" for larger 5+ min HD videos
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div className="rounded-2xl border border-white/15 bg-[#17171C] p-4 space-y-2.5">
                          <label className="block text-xs font-medium text-zinc-300">
                            Paste YouTube Video / Shorts URL or Direct MP4 Link
                          </label>
                          <input
                            type="url"
                            maxLength={1000}
                            value={externalVideoUrl}
                            onChange={(e) => {
                              const nextUrl = e.target.value;
                              setExternalVideoUrl(nextUrl);
                              if (nextUrl.includes('/shorts/')) {
                                setVideoFormat('short');
                              }
                              const ytThumb = getYouTubeThumbnailUrl(nextUrl);
                              if (ytThumb && !thumbnailBlob) {
                                setThumbnailPreview(ytThumb);
                              }
                            }}
                            placeholder="https://youtube.com/watch?v=... or https://youtu.be/..."
                            className="w-full rounded-xl border border-white/15 bg-[#111115] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:border-[#EC4899] focus:outline-none"
                          />
                          {extractYouTubeId(externalVideoUrl) && (
                            <p className="text-xs text-emerald-400">
                              YouTube video detected — plays instantly at any length with 0 MB cloud storage!
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setVideoFormat('long')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold ${
                        videoFormat === 'long'
                          ? 'border-[#EC4899] bg-[#EC4899]/15 text-white'
                          : 'border-white/10 bg-[#18181D] text-zinc-400'
                      }`}
                    >
                      <Film className="h-4 w-4" />
                      <span>Long Video (16:9)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoFormat('short')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold ${
                        videoFormat === 'short'
                          ? 'border-[#EC4899] bg-[#EC4899]/15 text-white'
                          : 'border-white/10 bg-[#18181D] text-zinc-400'
                      }`}
                    >
                      <Smartphone className="h-4 w-4" />
                      <span>Short (9:16)</span>
                    </button>
                  </div>

                  {(videoFile || editingVideo || (uploadSourceMode === 'link' && externalVideoUrl.trim())) && (
                    <VideoThumbnailStudio
                      videoSourceUrl={
                        uploadSourceMode === 'link'
                          ? null
                          : editingVideo
                            ? extractYouTubeId(editingVideo.videoUrl)
                              ? null
                              : editingVideo.videoUrl
                            : videoObjectUrl
                      }
                      existingThumbnailUrl={
                        editingVideo
                          ? editingVideo.thumbnailUrl
                          : uploadSourceMode === 'link'
                            ? getYouTubeThumbnailUrl(externalVideoUrl)
                            : null
                      }
                      format={videoFormat}
                      durationSeconds={editingVideo ? editingVideo.durationSeconds : durationSeconds}
                      onThumbnailChange={(blob, preview) => {
                        setThumbnailBlob(blob);
                        setThumbnailPreview(preview);
                      }}
                    />
                  )}

                  <div>
                    <label className="block text-xs font-medium text-zinc-300">
                      Video Title
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      value={videoTitle}
                      onChange={(e) => setVideoTitle(e.target.value)}
                      placeholder="Enter video title"
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      maxLength={2000}
                      value={videoDescription}
                      onChange={(e) => setVideoDescription(e.target.value)}
                      placeholder="Write a video description..."
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                    />
                  </div>

                  {playlists.length > 0 && (
                    <div>
                      <label className="block text-xs font-medium text-zinc-300">
                        Add to Playlist (Optional)
                      </label>
                      <select
                        value={videoPlaylistId}
                        onChange={(e) => setVideoPlaylistId(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                      >
                        <option value="">None</option>
                        {playlists.map((pl) => (
                          <option key={pl.id} value={pl.id}>
                            {pl.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {uploadProgress !== null && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-zinc-300 tabular-nums">
                        <span>Saving to Cloud...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-[#EC4899]"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {uploadError && (
                    <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                      {uploadError}
                    </p>
                  )}

                  {uploadSuccess && (
                    <p className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{uploadSuccess}</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={uploadProgress !== null}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#EC4899] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#DB2777] disabled:opacity-60"
                  >
                    <Upload className="h-4 w-4" />
                    <span>{editingVideo ? 'Save Changes' : 'Publish Video'}</span>
                  </button>
                </form>
              )}

              {activeTab === 'post' && (
                <form onSubmit={handlePostSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      { id: 'text' as const, label: 'Text Post', icon: MessageSquarePlus },
                      { id: 'photo_long' as const, label: 'Photo 16:9', icon: ImageIcon },
                      { id: 'photo_square' as const, label: 'Photo 1:1', icon: ImageIcon },
                      { id: 'poll' as const, label: 'Poll Post', icon: BarChart2 },
                    ].map((pt) => {
                      const Icon = pt.icon;
                      return (
                        <button
                          key={pt.id}
                          type="button"
                          onClick={() => setPostType(pt.id)}
                          className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                            postType === pt.id
                              ? 'border-[#EC4899] bg-[#EC4899]/15 text-white'
                              : 'border-white/10 bg-[#18181D] text-zinc-400'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{pt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-zinc-300">
                      {postType === 'poll' ? 'Poll Question' : 'Post Caption / Text'}
                    </label>
                    <textarea
                      rows={3}
                      maxLength={1500}
                      value={postText}
                      onChange={(e) => setPostText(e.target.value)}
                      placeholder={
                        postType === 'poll'
                          ? 'Ask your viewers a question...'
                          : 'Share an update with your viewers...'
                      }
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                    />
                  </div>

                  {(postType === 'photo_long' || postType === 'photo_square') && (
                    <div>
                      <input
                        ref={postImageInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setPostImageFile(f);
                          if (postImagePreview) URL.revokeObjectURL(postImagePreview);
                          setPostImagePreview(URL.createObjectURL(f));
                        }}
                        className="sr-only"
                      />
                      <button
                        type="button"
                        onClick={() => postImageInputRef.current?.click()}
                        className="flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-white/20 bg-[#17171C] px-4 py-5 text-center hover:border-[#EC4899]/60"
                      >
                        {postImagePreview ? (
                          <img
                            src={postImagePreview}
                            alt="Selected photo"
                            className={`mb-2 rounded-lg object-cover ${
                              postType === 'photo_square'
                                ? 'h-28 w-28 aspect-square'
                                : 'h-24 aspect-video'
                            }`}
                          />
                        ) : (
                          <ImagePlus className="mb-2 h-6 w-6 text-[#F472B6]" />
                        )}
                        <span className="text-xs font-semibold text-white">
                          {postImageFile
                            ? postImageFile.name
                            : `Select ${postType === 'photo_square' ? '1:1 Square' : '16:9 Long'} Photo from Gallery`}
                        </span>
                      </button>
                    </div>
                  )}

                  {postType === 'poll' && (
                    <div className="space-y-2.5">
                      <span className="block text-xs font-medium text-zinc-300">
                        Poll Options
                      </span>
                      {pollOptions.map((opt, idx) => (
                        <div key={idx} className="flex gap-2">
                          <input
                            type="text"
                            maxLength={80}
                            value={opt}
                            onChange={(e) => {
                              const next = [...pollOptions];
                              next[idx] = e.target.value;
                              setPollOptions(next);
                            }}
                            placeholder={`Option ${idx + 1}`}
                            className="flex-1 rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2 text-sm text-white focus:border-[#EC4899] focus:outline-none"
                          />
                          {pollOptions.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setPollOptions(pollOptions.filter((_, i) => i !== idx))
                              }
                              className="rounded-xl border border-white/10 px-3 text-zinc-400 hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))}
                      {pollOptions.length < 6 && (
                        <button
                          type="button"
                          onClick={() => setPollOptions([...pollOptions, ''])}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F472B6] hover:underline"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Option</span>
                        </button>
                      )}
                    </div>
                  )}

                  {postError && (
                    <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                      {postError}
                    </p>
                  )}

                  {postSuccess && (
                    <p className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{postSuccess}</span>
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={postLoading}
                    className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#EC4899] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#DB2777] disabled:opacity-60"
                  >
                    {postLoading ? 'Publishing...' : 'Publish Post'}
                  </button>
                </form>
              )}

              {activeTab === 'manage' && (
                <div className="space-y-6">
                  {/* Live Stream Settings */}
                  <form
                    onSubmit={handleSaveLive}
                    className="rounded-xl border border-white/[0.08] bg-[#17171C] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Radio className="h-4 w-4 text-[#EC4899]" />
                        <h3 className="font-display text-sm font-semibold text-white">
                          Live Stream Status
                        </h3>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={liveEnabled}
                        onClick={() => setLiveEnabled((p) => !p)}
                        className={`inline-flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${
                          liveEnabled ? 'bg-[#EC4899]' : 'bg-zinc-700'
                        }`}
                      >
                        <span
                          className={`h-5 w-5 rounded-full bg-white transition-transform ${
                            liveEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>

                    <input
                      type="text"
                      value={liveTitle}
                      onChange={(e) => setLiveTitle(e.target.value)}
                      placeholder="Live stream title"
                      className="w-full rounded-xl border border-white/15 bg-[#111115] px-3.5 py-2 text-sm text-white"
                    />
                    <input
                      type="url"
                      value={liveUrl}
                      onChange={(e) => setLiveUrl(e.target.value)}
                      placeholder="Live stream link (optional https://...)"
                      className="w-full rounded-xl border border-white/15 bg-[#111115] px-3.5 py-2 text-sm text-white"
                    />
                    <textarea
                      rows={2}
                      value={liveDesc}
                      onChange={(e) => setLiveDesc(e.target.value)}
                      placeholder="Live stream description"
                      className="w-full rounded-xl border border-white/15 bg-[#111115] px-3.5 py-2 text-sm text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
                    >
                      Save Live Status
                    </button>
                  </form>

                  {/* Create Playlist */}
                  <form
                    onSubmit={handleCreatePlaylist}
                    className="rounded-xl border border-white/[0.08] bg-[#17171C] p-4 space-y-3"
                  >
                    <h3 className="font-display text-sm font-semibold text-white">
                      Playlists
                    </h3>
                    <input
                      type="text"
                      value={newPlaylistTitle}
                      onChange={(e) => setNewPlaylistTitle(e.target.value)}
                      placeholder="New playlist title"
                      className="w-full rounded-xl border border-white/15 bg-[#111115] px-3.5 py-2 text-sm text-white"
                    />
                    <input
                      type="text"
                      value={newPlaylistDesc}
                      onChange={(e) => setNewPlaylistDesc(e.target.value)}
                      placeholder="Playlist description (optional)"
                      className="w-full rounded-xl border border-white/15 bg-[#111115] px-3.5 py-2 text-sm text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#EC4899] px-4 py-2 text-xs font-semibold text-white hover:bg-[#DB2777]"
                    >
                      Create Playlist
                    </button>

                    {playlists.length > 0 && (
                      <div className="mt-3 space-y-2 border-t border-white/[0.08] pt-3">
                        {playlists.map((pl) => (
                          <div
                            key={pl.id}
                            className="flex items-center justify-between rounded-lg bg-[#111115] px-3 py-2 text-xs text-white"
                          >
                            <span className="truncate">{pl.title}</span>
                            <button
                              type="button"
                              onClick={() => handleDeletePlaylist(pl.id)}
                              className="text-zinc-400 hover:text-red-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </form>

                  {manageMessage && (
                    <p className="text-xs text-emerald-300">{manageMessage}</p>
                  )}
                </div>
              )}

              {activeTab === 'channel' && (
                <div className="space-y-5">
                  <div className="flex items-center gap-4 rounded-xl border border-white/[0.08] bg-[#17171C] p-4">
                    <img
                      src={channel.logoUrl || DEFAULT_LOGO}
                      alt={channel.name}
                      referrerPolicy="no-referrer"
                      className="h-16 w-16 shrink-0 rounded-full object-cover border border-white/15"
                    />
                    <div className="flex-1 space-y-2">
                      <p className="text-xs text-zinc-400">
                        This logo appears at the top-left next to {channel.name} and on your Channel Page.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={logoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleLogoUpload}
                          className="sr-only"
                        />
                        <button
                          type="button"
                          disabled={uploadingLogo}
                          onClick={() => logoInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#EC4899] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#DB2777]"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>{uploadingLogo ? 'Uploading...' : 'Change Channel Logo'}</span>
                        </button>
                        {channel.logoUrl && (
                          <button
                            type="button"
                            onClick={handleResetLogo}
                            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs text-zinc-400 hover:text-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Reset</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Channel Banner Uploader */}
                  <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#17171C] p-4">
                    <div className="relative h-24 w-full overflow-hidden rounded-lg border border-white/10 bg-zinc-900">
                      {channel.bannerUrl ? (
                        <img
                          src={channel.bannerUrl}
                          alt={`${channel.name} banner`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1B1024] via-[#121218] to-[#09090B] text-xs text-zinc-400">
                          No custom banner set yet
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-zinc-400">
                        Upload your own Channel Banner (wide landscape image recommended).
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <input
                          ref={bannerInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleBannerUpload}
                          className="sr-only"
                        />
                        <button
                          type="button"
                          disabled={uploadingBanner}
                          onClick={() => bannerInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#EC4899] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#DB2777]"
                        >
                          <ImagePlus className="h-3.5 w-3.5" />
                          <span>
                            {uploadingBanner
                              ? 'Uploading...'
                              : channel.bannerUrl
                              ? 'Change Banner'
                              : 'Upload Banner'}
                          </span>
                        </button>
                        {channel.bannerUrl && (
                          <button
                            type="button"
                            onClick={handleResetBanner}
                            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs text-zinc-400 hover:text-white"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleSaveChannel} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-zinc-300">
                        Channel Name
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={channelName}
                        onChange={(e) => setChannelName(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300">
                        Channel Description
                      </label>
                      <textarea
                        rows={3}
                        maxLength={400}
                        value={channelBio}
                        onChange={(e) => setChannelBio(e.target.value)}
                        className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#18181D] px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>

                    {channelError && (
                      <p className="text-xs text-red-300">{channelError}</p>
                    )}
                    {channelNotice && (
                      <p className="text-xs text-emerald-300">{channelNotice}</p>
                    )}

                    <button
                      type="submit"
                      disabled={savingChannel}
                      className="flex min-h-[42px] w-full items-center justify-center rounded-xl bg-white px-5 py-2 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
                    >
                      {savingChannel ? 'Saving...' : 'Save Channel'}
                    </button>
                  </form>

                  {/* Feature Updating Mode Controls */}
                  <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Wrench className="h-4 w-4 text-amber-300" />
                      <h3 className="font-display text-sm font-semibold text-white">
                        Feature Updating Mode (আপডেটিং চলছে)
                      </h3>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-300">
                      Turn on Updating mode for any single option while fixing or updating it. All uploaded videos, photos, and posts stay safe while visitors see an Updating notice for that section only.
                    </p>

                    <div className="divide-y divide-white/[0.06]">
                      {FEATURE_CONTROLS.map((ctrl) => {
                        const enabled = Boolean(currentFlags[ctrl.key]);
                        const busy = savingFeatureKey === ctrl.key;
                        return (
                          <div
                            key={ctrl.key}
                            className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white">
                                {ctrl.label}
                              </p>
                              <p className="text-[11px] text-zinc-400">{ctrl.desc}</p>
                            </div>
                            <button
                              type="button"
                              role="switch"
                              aria-checked={enabled}
                              disabled={busy}
                              onClick={() => handleToggleUpdatingFeature(ctrl.key)}
                              className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors disabled:opacity-50 ${
                                enabled ? 'bg-amber-400' : 'bg-zinc-700'
                              }`}
                            >
                              <span
                                className={`h-5 w-5 rounded-full bg-white transition-transform ${
                                  enabled ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

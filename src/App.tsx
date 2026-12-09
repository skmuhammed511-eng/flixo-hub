import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { BottomNav } from './components/BottomNav';
import { ChannelPage } from './components/ChannelPage';
import { HomeFeed } from './components/HomeFeed';
import { LinksPage } from './components/LinksPage';
import { NotificationsModal } from './components/NotificationsModal';
import { OwnerStudioModal, StudioTab } from './components/OwnerStudioModal';
import { ProfilePage } from './components/ProfilePage';
import { SearchModal } from './components/SearchModal';
import { ShortsFeed } from './components/ShortsFeed';
import { SideDrawer } from './components/SideDrawer';
import { TopBar } from './components/TopBar';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import { auth, OWNER_EMAIL, signOutOwner } from './firebase';
import { TRANSLATIONS } from './i18n/translations';
import {
  DEFAULT_CHANNEL_CONFIG,
  deletePostRecord,
  deleteVideoRecord,
  ensureOwnerChannelDoc,
  incrementVideoView,
  loadAllChannelData,
  readCachedSnapshot,
  saveCachedSnapshot,
  savePublicProfile,
  togglePostHype,
  toggleProfileFriend,
  toggleSupporterCount,
  toggleVideoHype,
  voteOnPoll,
} from './services/flixoStore';
import type {
  ChannelConfig,
  ChannelSubTab,
  CommentItem,
  LanguageCode,
  MainTab,
  OwnerStatus,
  PlaylistItem,
  PostItem,
  PublicProfile,
  VideoItem,
  VisitorProfile,
} from './types';

const SUPPORT_KEY = 'flixo_viewer_supported';
const HYPE_VIDEOS_KEY = 'flixo_hyped_videos';
const HYPE_POSTS_KEY = 'flixo_hyped_posts';
const VOTED_POLLS_KEY = 'flixo_voted_polls';
const PROFILE_KEY = 'flixo_visitor_profile';
const FRIEND_PROFILES_KEY = 'flixo_friended_profiles';
const WATCHED_VIDEOS_KEY = 'flixo_watched_videos';
const LANG_KEY = 'flixo_language';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [initialCache] = useState(() => readCachedSnapshot());
  const [channel, setChannel] = useState<ChannelConfig>(
    () => initialCache?.channel || DEFAULT_CHANNEL_CONFIG
  );
  const [videos, setVideos] = useState<VideoItem[]>(() => initialCache?.videos || []);
  const [posts, setPosts] = useState<PostItem[]>(() => initialCache?.posts || []);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>(
    () => initialCache?.playlists || []
  );
  const [comments, setComments] = useState<CommentItem[]>(
    () => initialCache?.comments || []
  );
  const [profiles, setProfiles] = useState<PublicProfile[]>(
    () => initialCache?.profiles || []
  );
  const [isLoading, setIsLoading] = useState(() => !initialCache);
  const [cloudLoadError, setCloudLoadError] = useState<string | null>(null);

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<MainTab>('home');
  const [channelSubTab, setChannelSubTab] = useState<ChannelSubTab>('home');
  const [activeShortId, setActiveShortId] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);

  // Top-right overlays & settings
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [autoplayNext, setAutoplayNext] = useState(true);
  const [toastMessage, setToastMessage] = useState('');

  const [language, setLanguage] = useState<LanguageCode>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_KEY) as LanguageCode | null;
      return saved && TRANSLATIONS[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  });
  const t = TRANSLATIONS[language];

  // Visitor state
  const [isSupported, setIsSupported] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(SUPPORT_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isSupportPending, setIsSupportPending] = useState(false);
  const [hypedVideoIds, setHypedVideoIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(HYPE_VIDEOS_KEY, [])
  );
  const [hypedPostIds, setHypedPostIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(HYPE_POSTS_KEY, [])
  );
  const [votedPolls, setVotedPolls] = useState<Record<string, string>>(() =>
    readJsonStorage<Record<string, string>>(VOTED_POLLS_KEY, {})
  );
  const [visitorProfile, setVisitorProfile] = useState<VisitorProfile>(() =>
    readJsonStorage<VisitorProfile>(PROFILE_KEY, {
      displayName: '',
      channelName: '',
      avatarDataUrl: null,
      mobileNumber: '',
      pinCode: '',
      textCode: '',
    })
  );
  const [friendedProfileIds, setFriendedProfileIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(FRIEND_PROFILES_KEY, [])
  );
  const [watchedVideoIds, setWatchedVideoIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(WATCHED_VIDEOS_KEY, [])
  );

  // Owner session state via Firebase Auth
  const [authReady, setAuthReady] = useState(false);
  const [ownerStatus, setOwnerStatus] = useState<OwnerStatus>({
    isAuthenticated: false,
    email: null,
  });
  const [isStudioOpen, setIsStudioOpen] = useState(false);
  const [studioTab, setStudioTab] = useState<StudioTab>('upload');
  const [editingVideo, setEditingVideo] = useState<VideoItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    { kind: 'video'; item: VideoItem } | { kind: 'post'; item: PostItem } | null
  >(null);

  const ownerToken = ownerStatus.isAuthenticated ? 'firebase-owner' : null;
  const effectiveOwnerUnlocked = ownerStatus.isAuthenticated;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(''), 2600);
  }, []);

  const fetchAllData = useCallback(async () => {
    try {
      const data = await loadAllChannelData();
      setChannel(data.channel);
      setVideos(data.videos);
      setPosts(data.posts);
      setPlaylists(data.playlists);
      setComments(data.comments);
      setProfiles(data.profiles);
      setCloudLoadError(data.loadError);
    } catch {
      setCloudLoadError('Could not load latest cloud data. Tap Retry to reload.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  useEffect(() => {
    if (isLoading) return;
    saveCachedSnapshot({
      channel,
      videos,
      posts,
      playlists,
      comments,
      profiles,
    });
  }, [isLoading, channel, videos, posts, playlists, comments, profiles]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      const email = user?.email ?? null;
      const isOwner = Boolean(
        email &&
          email.toLowerCase() === OWNER_EMAIL.toLowerCase() &&
          user?.emailVerified
      );
      setOwnerStatus({
        isAuthenticated: isOwner,
        email,
      });
      setAuthReady(true);
      if (isOwner) {
        ensureOwnerChannelDoc()
          .then((docData) => setChannel(docData))
          .catch(() => {});
      }
    });
    return () => unsub();
  }, []);

  const handleLanguageChange = (lang: LanguageCode) => {
    setLanguage(lang);
    try {
      window.localStorage.setItem(LANG_KEY, lang);
    } catch {
      // Ignore storage error
    }
  };

  const handleToggleSupport = async () => {
    if (isSupportPending) return;
    setIsSupportPending(true);
    const nextSupported = !isSupported;
    try {
      const supporterCount = await toggleSupporterCount(
        nextSupported ? 'support' : 'unsupport'
      );
      setChannel((prev) => ({ ...prev, supporterCount }));
      setIsSupported(nextSupported);
      try {
        window.localStorage.setItem(SUPPORT_KEY, String(nextSupported));
      } catch {
        // Ignore
      }
    } catch {
      showToast('Connection interrupted. Please try again.');
    } finally {
      setIsSupportPending(false);
    }
  };

  const handleRecordView = useCallback(async (videoId: string) => {
    setWatchedVideoIds((prev) => {
      const next = [videoId, ...prev.filter((id) => id !== videoId)].slice(0, 60);
      try {
        window.localStorage.setItem(WATCHED_VIDEOS_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });

    try {
      const views = await incrementVideoView(videoId);
      setVideos((prev) =>
        prev.map((v) => (v.id === videoId ? { ...v, views } : v))
      );
      setSelectedVideo((prev) =>
        prev && prev.id === videoId ? { ...prev, views } : prev
      );
    } catch {
      // Non-blocking
    }
  }, []);

  const handleOpenVideo = (video: VideoItem) => {
    setSelectedVideo(video);
    handleRecordView(video.id);
  };

  const handleToggleVideoHype = async (videoId: string) => {
    const alreadyHyped = hypedVideoIds.includes(videoId);
    try {
      const hypes = await toggleVideoHype(
        videoId,
        alreadyHyped ? 'unhype' : 'hype'
      );
      setVideos((prev) =>
        prev.map((v) => (v.id === videoId ? { ...v, hypes } : v))
      );
      setSelectedVideo((prev) =>
        prev && prev.id === videoId ? { ...prev, hypes } : prev
      );
      const nextIds = alreadyHyped
        ? hypedVideoIds.filter((id) => id !== videoId)
        : [...hypedVideoIds, videoId];
      setHypedVideoIds(nextIds);
      try {
        window.localStorage.setItem(HYPE_VIDEOS_KEY, JSON.stringify(nextIds));
      } catch {
        // Ignore
      }
    } catch {
      showToast('Connection interrupted. Please try again.');
    }
  };

  const handleTogglePostHype = async (postId: string) => {
    const alreadyHyped = hypedPostIds.includes(postId);
    try {
      const hypes = await togglePostHype(
        postId,
        alreadyHyped ? 'unhype' : 'hype'
      );
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, hypes } : p))
      );
      const nextIds = alreadyHyped
        ? hypedPostIds.filter((id) => id !== postId)
        : [...hypedPostIds, postId];
      setHypedPostIds(nextIds);
      try {
        window.localStorage.setItem(HYPE_POSTS_KEY, JSON.stringify(nextIds));
      } catch {
        // Ignore
      }
    } catch {
      showToast('Connection interrupted. Please try again.');
    }
  };

  const handleVotePoll = async (postId: string, optionId: string) => {
    if (votedPolls[postId]) return;
    try {
      const pollOptions = await voteOnPoll(postId, optionId);
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, pollOptions } : p))
      );
      const nextVoted = { ...votedPolls, [postId]: optionId };
      setVotedPolls(nextVoted);
      try {
        window.localStorage.setItem(VOTED_POLLS_KEY, JSON.stringify(nextVoted));
      } catch {
        // Ignore
      }
    } catch {
      showToast('Connection interrupted. Please try again.');
    }
  };

  const handleShare = async (title: string) => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${channel.name} — ${title}`, url: shareUrl });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast(t.copiedLink);
    } catch {
      showToast(t.copiedLink);
    }
  };

  const handleSaveVisitorProfile = async (nextProfile: VisitorProfile) => {
    const serverProfile = await savePublicProfile(nextProfile);
    const savedProfile: VisitorProfile = {
      ...nextProfile,
      id: serverProfile.id,
    };
    setVisitorProfile(savedProfile);
    setProfiles((prev) => {
      const exists = prev.some((p) => p.id === serverProfile.id);
      if (exists) {
        return prev.map((p) => (p.id === serverProfile.id ? serverProfile : p));
      }
      return [serverProfile, ...prev];
    });
    try {
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(savedProfile));
    } catch {
      // Ignore
    }
  };

  const handleToggleFriendProfile = async (profileId: string) => {
    const alreadyFriended = friendedProfileIds.includes(profileId);
    try {
      const friendCount = await toggleProfileFriend(
        profileId,
        alreadyFriended ? 'unfriend' : 'friend'
      );
      setProfiles((prev) =>
        prev.map((p) => (p.id === profileId ? { ...p, friendCount } : p))
      );
      const nextIds = alreadyFriended
        ? friendedProfileIds.filter((id) => id !== profileId)
        : [...friendedProfileIds, profileId];
      setFriendedProfileIds(nextIds);
      try {
        window.localStorage.setItem(FRIEND_PROFILES_KEY, JSON.stringify(nextIds));
      } catch {
        // Ignore
      }
    } catch {
      showToast('Connection interrupted. Please try again.');
    }
  };

  const openChannelPage = () => {
    setSelectedVideo(null);
    setActiveTab('flixo');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !ownerStatus.isAuthenticated) return;
    try {
      if (pendingDelete.kind === 'video') {
        const video = pendingDelete.item;
        await deleteVideoRecord(video);
        setVideos((prev) => prev.filter((v) => v.id !== video.id));
        setWatchedVideoIds((prev) => {
          const next = prev.filter((vid) => vid !== video.id);
          try {
            window.localStorage.setItem(WATCHED_VIDEOS_KEY, JSON.stringify(next));
          } catch {
            // Ignore
          }
          return next;
        });
        if (selectedVideo?.id === video.id) setSelectedVideo(null);
      } else {
        const id = pendingDelete.item.id;
        await deletePostRecord(id);
        setPosts((prev) => prev.filter((p) => p.id !== id));
      }
    } catch {
      showToast('Could not complete delete. Please try again.');
    } finally {
      setPendingDelete(null);
    }
  };

  const longVideosQueue = videos.filter((v) => v.format === 'long');
  const shortVideos = videos.filter((v) => v.format === 'short');
  const watchedVideos = watchedVideoIds
    .map((id) => videos.find((v) => v.id === id))
    .filter((v): v is VideoItem => Boolean(v));

  return (
    <div
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      className="min-h-screen bg-[#09090B] text-[#F4F4F6] pb-16"
    >
      <TopBar
        channel={channel}
        hasUnreadNotifications={videos.length > 0 || posts.length > 0 || channel.live.isLive}
        onLogoClick={() => {
          setActiveTab('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenNotifications={() => setIsNotificationsOpen(true)}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenMenu={() => setIsMenuOpen(true)}
      />

      {cloudLoadError && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-2 text-center text-xs text-amber-200">
          <span>{cloudLoadError}</span>
          <button
            type="button"
            onClick={() => {
              setCloudLoadError(null);
              fetchAllData();
            }}
            className="ml-3 font-semibold text-white underline"
          >
            Retry
          </button>
          <button
            type="button"
            onClick={() => setCloudLoadError(null)}
            className="ml-3 text-amber-300/80 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      <main>
        {activeTab === 'home' && (
          <HomeFeed
            channel={channel}
            videos={videos}
            posts={posts}
            comments={comments}
            visitorProfile={visitorProfile}
            hypedVideoIds={hypedVideoIds}
            hypedPostIds={hypedPostIds}
            votedPolls={votedPolls}
            isOwnerUnlocked={effectiveOwnerUnlocked}
            ownerToken={ownerToken}
            onSelectVideo={handleOpenVideo}
            onOpenShortsTab={(shortId) => {
              setActiveShortId(shortId || null);
              setActiveTab('shorts');
            }}
            onToggleVideoHype={handleToggleVideoHype}
            onTogglePostHype={handleTogglePostHype}
            onVotePoll={handleVotePoll}
            onShare={handleShare}
            onEditVideo={(video) => {
              setEditingVideo(video);
              setStudioTab('upload');
              setIsStudioOpen(true);
            }}
            onDeleteVideo={(video) =>
              setPendingDelete({ kind: 'video', item: video })
            }
            onDeletePost={(post) =>
              setPendingDelete({ kind: 'post', item: post })
            }
            onCommentAdded={(c) => setComments((prev) => [c, ...prev])}
            onCommentDeleted={(id) =>
              setComments((prev) => prev.filter((c) => c.id !== id))
            }
            onOpenOwnerStudio={() => {
              setEditingVideo(null);
              setStudioTab('upload');
              setIsStudioOpen(true);
            }}
            onOpenChannel={openChannelPage}
            t={t}
            isLoading={isLoading}
          />
        )}

        {activeTab === 'shorts' && (
          <ShortsFeed
            shorts={shortVideos}
            initialShortId={activeShortId}
            channel={channel}
            isSupported={isSupported}
            isSupportPending={isSupportPending}
            hypedVideoIds={hypedVideoIds}
            comments={comments}
            visitorProfile={visitorProfile}
            isOwnerUnlocked={effectiveOwnerUnlocked}
            ownerToken={ownerToken}
            onToggleSupport={handleToggleSupport}
            onToggleHype={handleToggleVideoHype}
            onRecordView={handleRecordView}
            onShare={handleShare}
            onCommentAdded={(c) => setComments((prev) => [c, ...prev])}
            onCommentDeleted={(id) =>
              setComments((prev) => prev.filter((c) => c.id !== id))
            }
            onOpenOwnerStudio={() => {
              setEditingVideo(null);
              setStudioTab('upload');
              setIsStudioOpen(true);
            }}
            onOpenChannel={openChannelPage}
            t={t}
          />
        )}

        {activeTab === 'flixo' && (
          <ChannelPage
            channel={channel}
            videos={videos}
            posts={posts}
            playlists={playlists}
            comments={comments}
            visitorProfile={visitorProfile}
            subTab={channelSubTab}
            onSubTabChange={setChannelSubTab}
            isSupported={isSupported}
            isSupportPending={isSupportPending}
            hypedPostIds={hypedPostIds}
            votedPolls={votedPolls}
            isOwnerUnlocked={effectiveOwnerUnlocked}
            ownerToken={ownerToken}
            onToggleSupport={handleToggleSupport}
            onSelectVideo={handleOpenVideo}
            onOpenShort={(shortId) => {
              setActiveShortId(shortId);
              setActiveTab('shorts');
            }}
            onTogglePostHype={handleTogglePostHype}
            onVotePoll={handleVotePoll}
            onShare={handleShare}
            onDeletePost={(post) =>
              setPendingDelete({ kind: 'post', item: post })
            }
            onCommentAdded={(c) => setComments((prev) => [c, ...prev])}
            onCommentDeleted={(id) =>
              setComments((prev) => prev.filter((c) => c.id !== id))
            }
            onOpenChannelSettings={() => {
              setEditingVideo(null);
              setStudioTab('channel');
              setIsStudioOpen(true);
            }}
            t={t}
          />
        )}

        {activeTab === 'links' && <LinksPage t={t} />}

        {activeTab === 'profile' && (
          <ProfilePage
            channel={channel}
            profile={visitorProfile}
            profiles={profiles}
            friendedProfileIds={friendedProfileIds}
            watchedVideos={watchedVideos}
            onSaveProfile={handleSaveVisitorProfile}
            onToggleFriend={handleToggleFriendProfile}
            onSelectVideo={handleOpenVideo}
            onOpenShort={(shortId) => {
              setActiveShortId(shortId);
              setActiveTab('shorts');
            }}
            isOwnerUnlocked={effectiveOwnerUnlocked}
            onOpenOwnerStudio={() => {
              setEditingVideo(null);
              setStudioTab('upload');
              setIsStudioOpen(true);
            }}
            t={t}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab !== 'shorts') setActiveShortId(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        t={t}
      />

      <SideDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        language={language}
        onChangeLanguage={handleLanguageChange}
        autoplayNext={autoplayNext}
        onToggleAutoplay={() => setAutoplayNext((p) => !p)}
        isOwnerUnlocked={Boolean(ownerToken)}
        onOpenOwnerStudio={() => {
          setEditingVideo(null);
          setStudioTab('upload');
          setIsStudioOpen(true);
        }}
        t={t}
      />

      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        channel={channel}
        videos={videos}
        posts={posts}
        onOpenVideo={handleOpenVideo}
        onOpenPosts={() => {
          setChannelSubTab('posts');
          setActiveTab('flixo');
        }}
        onOpenLive={() => {
          setChannelSubTab('live');
          setActiveTab('flixo');
        }}
        t={t}
      />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        videos={videos}
        posts={posts}
        profiles={profiles}
        friendedProfileIds={friendedProfileIds}
        myProfileId={visitorProfile.id}
        onSelectVideo={(video) => {
          if (video.format === 'short') {
            setActiveShortId(video.id);
            setActiveTab('shorts');
          } else {
            handleOpenVideo(video);
          }
        }}
        onSelectPost={() => {
          setChannelSubTab('posts');
          setActiveTab('flixo');
        }}
        onToggleFriend={handleToggleFriendProfile}
        t={t}
      />

      <VideoPlayerModal
        video={selectedVideo}
        queue={longVideosQueue}
        autoplayNext={autoplayNext}
        channel={channel}
        isSupported={isSupported}
        isSupportPending={isSupportPending}
        isHyped={selectedVideo ? hypedVideoIds.includes(selectedVideo.id) : false}
        comments={comments}
        visitorProfile={visitorProfile}
        isOwnerUnlocked={effectiveOwnerUnlocked}
        ownerToken={ownerToken}
        onToggleSupport={handleToggleSupport}
        onToggleHype={handleToggleVideoHype}
        onShare={handleShare}
        onSelectVideo={handleOpenVideo}
        onCommentAdded={(c) => setComments((prev) => [c, ...prev])}
        onCommentDeleted={(id) =>
          setComments((prev) => prev.filter((c) => c.id !== id))
        }
        onOpenChannel={openChannelPage}
        onClose={() => setSelectedVideo(null)}
        t={t}
      />

      <OwnerStudioModal
        isOpen={isStudioOpen}
        initialTab={studioTab}
        editingVideo={editingVideo}
        channel={channel}
        playlists={playlists}
        ownerStatus={ownerStatus}
        authReady={authReady}
        onClose={() => {
          setIsStudioOpen(false);
          setEditingVideo(null);
        }}
        onLockOwner={() => {
          signOutOwner().catch(() => {});
          setIsStudioOpen(false);
        }}
        onChannelUpdated={(updated) => setChannel(updated)}
        onVideoUploaded={(created) => setVideos((prev) => [created, ...prev])}
        onVideoUpdated={(updated) =>
          setVideos((prev) =>
            prev.map((v) => (v.id === updated.id ? updated : v))
          )
        }
        onPostCreated={(post) => setPosts((prev) => [post, ...prev])}
        onPlaylistCreated={(pl) => setPlaylists((prev) => [pl, ...prev])}
        onPlaylistDeleted={(plId) => {
          setPlaylists((prev) => prev.filter((p) => p.id !== plId));
          setVideos((prev) =>
            prev.map((v) => (v.playlistId === plId ? { ...v, playlistId: null } : v))
          );
        }}
      />

      {pendingDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm deletion"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPendingDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#131317] p-6 shadow-2xl"
          >
            <h3 className="font-display text-lg font-semibold text-white">
              Delete {pendingDelete.kind === 'video' ? 'Video' : 'Post'}
            </h3>
            <p className="mt-2 text-sm text-zinc-300">
              Permanently remove this {pendingDelete.kind} from your channel?
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="min-h-[40px] rounded-xl border border-white/15 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/[0.06]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="min-h-[40px] rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full border border-white/15 bg-[#18181D] px-4 py-2 text-xs font-semibold text-white shadow-xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

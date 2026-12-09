import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { getYouTubeThumbnailUrl } from '../utils/format';
import type {
  ChannelConfig,
  CommentItem,
  LiveConfig,
  PlaylistItem,
  PollOption,
  PostItem,
  PostType,
  PublicProfile,
  UpdatingFeatures,
  VideoFormat,
  VideoItem,
  VisitorProfile,
} from '../types';

const CHUNK_SIZE = 680 * 1024; // 680KB binary => ~928KB base64 (safely < 960KB rule cap)
const MAX_VIDEO_BYTES = 340 * 1024 * 1024;
const SNAPSHOT_CACHE_KEY = 'flixo_channel_snapshot_v1';
const MEDIA_IDB_NAME = 'flixo_media_cache_v1';
const MEDIA_IDB_STORE = 'videos';

export const DEFAULT_UPDATING_FEATURES: UpdatingFeatures = {
  videos: false,
  shorts: false,
  posts: false,
  comments: false,
  profile: false,
};

export const DEFAULT_CHANNEL_CONFIG: ChannelConfig = {
  name: 'FLIXO HUB',
  bio: 'Official FLIXO HUB personal video channel. Watch Long videos, vertical Shorts, community posts, and support the channel directly.',
  logoUrl: null,
  bannerUrl: null,
  supporterCount: 0,
  live: { isLive: false, title: '', description: '', streamUrl: '' },
  updatingFeatures: { ...DEFAULT_UPDATING_FEATURES },
};

const mediaBlobUrlCache = new Map<string, string>();
const mediaInFlight = new Map<string, Promise<string>>();

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(MEDIA_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const dbInst = req.result;
        if (!dbInst.objectStoreNames.contains(MEDIA_IDB_STORE)) {
          dbInst.createObjectStore(MEDIA_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function getCachedMediaBlob(mediaId: string): Promise<Blob | null> {
  const idb = await openMediaDb();
  if (!idb) return null;
  return new Promise((resolve) => {
    try {
      const tx = idb.transaction(MEDIA_IDB_STORE, 'readonly');
      const req = tx.objectStore(MEDIA_IDB_STORE).get(mediaId);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function putCachedMediaBlob(mediaId: string, blob: Blob): Promise<void> {
  const idb = await openMediaDb();
  if (!idb) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = idb.transaction(MEDIA_IDB_STORE, 'readwrite');
      tx.objectStore(MEDIA_IDB_STORE).put(blob, mediaId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function toIsoDate(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string' && value) {
    return value;
  }
  return new Date().toISOString();
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function blobSliceToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file chunk.'));
    reader.readAsDataURL(blob);
  });
}

function base64ToUint8Array(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function compressImageToDataUrl(
  input: Blob | string,
  maxDimension: number,
  maxChars: number,
  squareCrop = false
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let objectUrl: string | null = null;

    img.onload = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      try {
        const canvas = document.createElement('canvas');
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (squareCrop) {
          const minDim = Math.min(img.width, img.height);
          sx = (img.width - minDim) / 2;
          sy = (img.height - minDim) / 2;
          sw = minDim;
          sh = minDim;
          canvas.width = maxDimension;
          canvas.height = maxDimension;
        } else {
          const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
        }

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image.'));
          return;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

        const qualities = [0.85, 0.72, 0.58, 0.45];
        for (const q of qualities) {
          const out = canvas.toDataURL('image/jpeg', q);
          if (out.length <= maxChars) {
            resolve(out);
            return;
          }
        }
        // Iteratively downscale until strictly <= maxChars
        let w = canvas.width;
        let h = canvas.height;
        for (let step = 0; step < 5; step++) {
          w = Math.max(64, Math.round(w * 0.7));
          h = Math.max(64, Math.round(h * 0.7));
          canvas.width = w;
          canvas.height = h;
          const nextCtx = canvas.getContext('2d');
          if (!nextCtx) break;
          nextCtx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
          const out = canvas.toDataURL('image/jpeg', 0.55);
          if (out.length <= maxChars) {
            resolve(out);
            return;
          }
        }
        resolve(canvas.toDataURL('image/jpeg', 0.4));
      } catch (err) {
        reject(err);
      }
    };

    img.onerror = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error('Invalid image file.'));
    };

    if (typeof input === 'string') {
      img.src = input;
    } else {
      objectUrl = URL.createObjectURL(input);
      img.src = objectUrl;
    }
  });
}

function mapChannelData(raw: Record<string, unknown>): ChannelConfig {
  const liveRaw = (raw.live as Record<string, unknown>) || {};
  const flagsRaw = (raw.updatingFeatures as Record<string, unknown>) || {};
  return {
    name:
      typeof raw.name === 'string' && raw.name.trim()
        ? raw.name.trim()
        : DEFAULT_CHANNEL_CONFIG.name,
    bio: typeof raw.bio === 'string' ? raw.bio : DEFAULT_CHANNEL_CONFIG.bio,
    logoUrl: typeof raw.logoUrl === 'string' ? raw.logoUrl : null,
    bannerUrl: typeof raw.bannerUrl === 'string' ? raw.bannerUrl : null,
    supporterCount:
      typeof raw.supporterCount === 'number' && raw.supporterCount >= 0
        ? Math.floor(raw.supporterCount)
        : 0,
    live: {
      isLive: Boolean(liveRaw.isLive),
      title: typeof liveRaw.title === 'string' ? liveRaw.title : '',
      description: typeof liveRaw.description === 'string' ? liveRaw.description : '',
      streamUrl: typeof liveRaw.streamUrl === 'string' ? liveRaw.streamUrl : '',
    },
    updatingFeatures: {
      videos: Boolean(flagsRaw.videos),
      shorts: Boolean(flagsRaw.shorts),
      posts: Boolean(flagsRaw.posts),
      comments: Boolean(flagsRaw.comments),
      profile: Boolean(flagsRaw.profile),
    },
  };
}

export interface ChannelLoadResult {
  channel: ChannelConfig;
  videos: VideoItem[];
  posts: PostItem[];
  playlists: PlaylistItem[];
  comments: CommentItem[];
  profiles: PublicProfile[];
  loadError: string | null;
}

export function readCachedSnapshot(): ChannelLoadResult | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChannelLoadResult>;
    if (!parsed.channel) return null;
    return {
      channel: {
        ...DEFAULT_CHANNEL_CONFIG,
        ...parsed.channel,
        updatingFeatures: {
          ...DEFAULT_UPDATING_FEATURES,
          ...(parsed.channel.updatingFeatures || {}),
        },
      },
      videos: Array.isArray(parsed.videos) ? parsed.videos : [],
      posts: Array.isArray(parsed.posts) ? parsed.posts : [],
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      loadError: null,
    };
  } catch {
    return null;
  }
}

export function saveCachedSnapshot(data: Omit<ChannelLoadResult, 'loadError'>): void {
  try {
    // Keep only compact metadata (skip bulky inline thumbnails if huge) so localStorage never overflows
    const compactVideos = data.videos.map((v) => ({
      ...v,
      thumbnailUrl:
        v.thumbnailUrl && v.thumbnailUrl.length < 180_000 ? v.thumbnailUrl : null,
    }));
    const compactPosts = data.posts.map((p) => ({
      ...p,
      imageUrl: p.imageUrl && p.imageUrl.length < 180_000 ? p.imageUrl : null,
    }));
    window.localStorage.setItem(
      SNAPSHOT_CACHE_KEY,
      JSON.stringify({
        channel: {
          ...data.channel,
          logoUrl:
            data.channel.logoUrl && data.channel.logoUrl.length < 180_000
              ? data.channel.logoUrl
              : null,
          bannerUrl:
            data.channel.bannerUrl && data.channel.bannerUrl.length < 180_000
              ? data.channel.bannerUrl
              : null,
        },
        videos: compactVideos,
        posts: compactPosts,
        playlists: data.playlists,
        comments: data.comments.slice(0, 60),
        profiles: data.profiles.slice(0, 50),
      })
    );
  } catch {
    // Ignore localStorage quota error
  }
}

function formatFirestoreFailureMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.toLowerCase().includes('quota exceeded')) {
    return 'Daily cloud database quota exceeded. Quota resets tomorrow, and your uploaded data remains safe.';
  }
  if (msg.toLowerCase().includes('offline') || msg.toLowerCase().includes('unavailable')) {
    return 'Cloud connection temporarily offline. Showing cached data where available.';
  }
  return 'Could not refresh latest cloud data. Tap Retry to reload.';
}

export async function loadAllChannelData(): Promise<ChannelLoadResult> {
  const cached = readCachedSnapshot();
  let channel = cached?.channel || { ...DEFAULT_CHANNEL_CONFIG };
  let loadError: string | null = null;

  try {
    const channelSnap = await getDoc(doc(db, 'channel', 'main'));
    if (channelSnap.exists()) {
      channel = mapChannelData(channelSnap.data() as Record<string, unknown>);
    }
  } catch (err) {
    loadError = formatFirestoreFailureMessage(err);
  }

  const fetchCollection = async (colName: string) => {
    const q = query(
      collection(db, colName),
      where('visibility', '==', 'public'),
      limit(100)
    );
    return await getDocs(q);
  };

  const results = await Promise.allSettled([
    fetchCollection('videos'),
    fetchCollection('posts'),
    fetchCollection('playlists'),
    fetchCollection('comments'),
    fetchCollection('profiles'),
  ]);

  const [videoRes, postRes, playlistRes, commentRes, profileRes] = results;
  for (const res of results) {
    if (res.status === 'rejected' && !loadError) {
      loadError = formatFirestoreFailureMessage(res.reason);
    }
  }

  const videoSnap = videoRes.status === 'fulfilled' ? videoRes.value : null;
  const postSnap = postRes.status === 'fulfilled' ? postRes.value : null;
  const playlistSnap = playlistRes.status === 'fulfilled' ? playlistRes.value : null;
  const commentSnap = commentRes.status === 'fulfilled' ? commentRes.value : null;
  const profileSnap = profileRes.status === 'fulfilled' ? profileRes.value : null;

  const videos: VideoItem[] = videoSnap
    ? videoSnap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          const mediaId = typeof data.mediaId === 'string' ? data.mediaId : undefined;
          return {
            id: d.id,
            title: String(data.title || ''),
            description: String(data.description || ''),
            format: (data.format === 'short' ? 'short' : 'long') as VideoFormat,
            videoUrl: mediaId ? `firestore://${mediaId}` : String(data.videoUrl || ''),
            mediaId,
            mimeType: typeof data.mimeType === 'string' ? data.mimeType : 'video/mp4',
            thumbnailUrl: typeof data.thumbnailUrl === 'string' ? data.thumbnailUrl : null,
            durationSeconds: Number(data.durationSeconds || 0),
            views: Number(data.views || 0),
            hypes: Number(data.hypes || 0),
            playlistId: typeof data.playlistId === 'string' ? data.playlistId : null,
            createdAt: toIsoDate(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : cached?.videos || [];

  const posts: PostItem[] = postSnap
    ? postSnap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            type: (['text', 'photo_long', 'photo_square', 'poll'].includes(
              String(data.type)
            )
              ? data.type
              : 'text') as PostType,
            text: String(data.text || ''),
            imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : null,
            pollOptions: Array.isArray(data.pollOptions)
              ? (data.pollOptions as PollOption[])
              : [],
            hypes: Number(data.hypes || 0),
            createdAt: toIsoDate(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : cached?.posts || [];

  const playlists: PlaylistItem[] = playlistSnap
    ? playlistSnap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            title: String(data.title || ''),
            description: String(data.description || ''),
            createdAt: toIsoDate(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : cached?.playlists || [];

  const comments: CommentItem[] = commentSnap
    ? commentSnap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            targetType: (data.targetType === 'post' ? 'post' : 'video') as 'video' | 'post',
            targetId: String(data.targetId || ''),
            authorName: String(data.authorName || 'Viewer'),
            authorAvatar: typeof data.authorAvatar === 'string' ? data.authorAvatar : null,
            text: String(data.text || ''),
            createdAt: toIsoDate(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : cached?.comments || [];

  const profiles: PublicProfile[] = profileSnap
    ? profileSnap.docs
        .map((d) => {
          const data = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            displayName: String(data.displayName || ''),
            channelName: String(data.channelName || ''),
            avatarDataUrl: typeof data.avatarDataUrl === 'string' ? data.avatarDataUrl : null,
            friendCount: Number(data.friendCount || 0),
            createdAt: toIsoDate(data.createdAt),
          };
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : cached?.profiles || [];

  if (!loadError) {
    saveCachedSnapshot({ channel, videos, posts, playlists, comments, profiles });
  }

  return { channel, videos, posts, playlists, comments, profiles, loadError };
}

export async function ensureOwnerChannelDoc(): Promise<ChannelConfig> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Owner sign-in is required.');
  }
  const ref = doc(db, 'channel', 'main');
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return mapChannelData(snap.data() as Record<string, unknown>);
    }
    await setDoc(ref, {
      name: DEFAULT_CHANNEL_CONFIG.name,
      bio: DEFAULT_CHANNEL_CONFIG.bio,
      logoUrl: null,
      bannerUrl: null,
      supporterCount: 0,
      live: DEFAULT_CHANNEL_CONFIG.live,
      updatingFeatures: DEFAULT_CHANNEL_CONFIG.updatingFeatures,
      visibility: 'public',
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...DEFAULT_CHANNEL_CONFIG };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'channel/main');
  }
}

export async function saveChannelInfo(name: string, bio: string): Promise<ChannelConfig> {
  const current = await ensureOwnerChannelDoc();
  try {
    await updateDoc(doc(db, 'channel', 'main'), {
      name: name.trim().slice(0, 60),
      bio: bio.trim().slice(0, 400),
      updatedAt: serverTimestamp(),
    });
    return { ...current, name: name.trim().slice(0, 60), bio: bio.trim().slice(0, 400) };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'channel/main');
  }
}

export async function saveChannelLogo(logoFile: Blob | null): Promise<ChannelConfig> {
  const current = await ensureOwnerChannelDoc();
  const logoUrl = logoFile
    ? await compressImageToDataUrl(logoFile, 512, 320_000, true)
    : null;
  try {
    await updateDoc(doc(db, 'channel', 'main'), {
      logoUrl,
      updatedAt: serverTimestamp(),
    });
    return { ...current, logoUrl };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'channel/main');
  }
}

export async function saveChannelBanner(bannerFile: Blob | null): Promise<ChannelConfig> {
  const current = await ensureOwnerChannelDoc();
  const bannerUrl = bannerFile
    ? await compressImageToDataUrl(bannerFile, 1600, 450_000, false)
    : null;
  try {
    await updateDoc(doc(db, 'channel', 'main'), {
      bannerUrl,
      updatedAt: serverTimestamp(),
    });
    return { ...current, bannerUrl };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'channel/main');
  }
}

export async function saveLiveConfig(live: LiveConfig): Promise<ChannelConfig> {
  const current = await ensureOwnerChannelDoc();
  const cleanLive: LiveConfig = {
    isLive: Boolean(live.isLive),
    title: live.title.trim().slice(0, 120),
    description: live.description.trim().slice(0, 500),
    streamUrl: live.streamUrl.trim().slice(0, 500),
  };
  try {
    await updateDoc(doc(db, 'channel', 'main'), {
      live: cleanLive,
      updatedAt: serverTimestamp(),
    });
    return { ...current, live: cleanLive };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'channel/main');
  }
}

export async function saveUpdatingFeatures(
  updatingFeatures: UpdatingFeatures
): Promise<ChannelConfig> {
  const current = await ensureOwnerChannelDoc();
  try {
    await updateDoc(doc(db, 'channel', 'main'), {
      updatingFeatures,
      updatedAt: serverTimestamp(),
    });
    return { ...current, updatingFeatures };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'channel/main');
  }
}

export async function toggleSupporterCount(
  action: 'support' | 'unsupport'
): Promise<number> {
  const ref = doc(db, 'channel', 'main');
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return 0;
    const current = Number(snap.data()?.supporterCount || 0);
    const next = action === 'support' ? current + 1 : Math.max(0, current - 1);
    if (next === current) return current;
    await updateDoc(ref, {
      supporterCount: next,
      updatedAt: serverTimestamp(),
    });
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'channel/main');
  }
}

export async function uploadVideoRecord(params: {
  videoFile?: File | null;
  externalVideoUrl?: string;
  thumbnailBlob: Blob | null;
  title: string;
  description: string;
  format: VideoFormat;
  durationSeconds: number;
  playlistId: string | null;
  onProgress: (percent: number) => void;
}): Promise<VideoItem> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Owner sign-in is required.');

  const cleanExternalUrl = params.externalVideoUrl?.trim() || '';
  if (!params.videoFile && !cleanExternalUrl) {
    throw new Error('Please choose a video file or enter a video link.');
  }

  await ensureOwnerChannelDoc();

  const videoId = makeId();
  const safeTitle = params.title.trim().slice(0, 120);
  const safeDesc = params.description.trim().slice(0, 2000);
  const safeDuration = Math.min(86400, Math.max(0, Math.round(params.durationSeconds || 0)));

  if (cleanExternalUrl) {
    if (!/^https?:\/\/.+/i.test(cleanExternalUrl) || cleanExternalUrl.length > 1000) {
      throw new Error('Please enter a valid http/https video or YouTube link.');
    }
    params.onProgress(50);
    const customThumb = params.thumbnailBlob
      ? await compressImageToDataUrl(params.thumbnailBlob, 1080, 350_000, false)
      : null;
    const thumbnailUrl = customThumb || getYouTubeThumbnailUrl(cleanExternalUrl);

    params.onProgress(85);
    try {
      await setDoc(doc(db, 'videos', videoId), {
        id: videoId,
        title: safeTitle,
        description: safeDesc,
        format: params.format,
        mediaId: null,
        videoUrl: cleanExternalUrl,
        mimeType: 'video/mp4',
        thumbnailUrl,
        durationSeconds: safeDuration,
        views: 0,
        hypes: 0,
        playlistId: params.playlistId || null,
        visibility: 'public',
        ownerUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `videos/${videoId}`);
    }

    params.onProgress(100);
    return {
      id: videoId,
      title: safeTitle,
      description: safeDesc,
      format: params.format,
      videoUrl: cleanExternalUrl,
      mimeType: 'video/mp4',
      thumbnailUrl,
      durationSeconds: safeDuration,
      views: 0,
      hypes: 0,
      playlistId: params.playlistId || null,
      createdAt: new Date().toISOString(),
    };
  }

  const file = params.videoFile!;
  if (file.size > MAX_VIDEO_BYTES) {
    throw new Error(
      'Video file is over 340 MB. Please compress it or use the Video / YouTube Link option.'
    );
  }

  const mediaId = makeId();
  const mimeType = file.type || 'video/mp4';
  const chunkCount = Math.max(1, Math.ceil(file.size / CHUNK_SIZE));

  params.onProgress(3);
  try {
    await setDoc(doc(db, 'media', mediaId), {
      id: mediaId,
      mimeType: mimeType.slice(0, 80),
      chunkCount,
      totalBytes: file.size,
      visibility: 'public',
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `media/${mediaId}`);
  }

  const uploadedChunkIndices: number[] = [];
  const cleanupPartialMedia = async () => {
    try {
      await Promise.allSettled(
        uploadedChunkIndices.map((idx) =>
          deleteDoc(doc(db, 'media', mediaId, 'chunks', `chunk_${idx}`))
        )
      );
      await deleteDoc(doc(db, 'media', mediaId));
    } catch {
      // Best-effort cleanup
    }
  };

  for (let index = 0; index < chunkCount; index += 1) {
    const slice = file.slice(
      index * CHUNK_SIZE,
      Math.min(file.size, (index + 1) * CHUNK_SIZE)
    );
    const base64 = await blobSliceToBase64(slice);
    const chunkPath = `media/${mediaId}/chunks/chunk_${index}`;
    let lastErr: unknown = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        await setDoc(doc(db, 'media', mediaId, 'chunks', `chunk_${index}`), {
          index,
          data: base64,
          visibility: 'public',
          ownerUid: uid,
        });
        lastErr = null;
        uploadedChunkIndices.push(index);
        break;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        if (msg.includes('quota exceeded') || msg.includes('permission-denied')) {
          break;
        }
        await new Promise((r) => window.setTimeout(r, 800 * (attempt + 1)));
      }
    }
    if (lastErr) {
      void cleanupPartialMedia();
      handleFirestoreError(lastErr, OperationType.CREATE, chunkPath);
    }
    params.onProgress(Math.min(92, Math.round(((index + 1) / chunkCount) * 90) + 3));
  }

  // Cache locally in memory AND IndexedDB so owner/viewers don't re-read Firestore chunks
  mediaBlobUrlCache.set(mediaId, URL.createObjectURL(file));
  void putCachedMediaBlob(mediaId, file);

  const thumbnailUrl = params.thumbnailBlob
    ? await compressImageToDataUrl(params.thumbnailBlob, 1080, 350_000, false)
    : null;

  params.onProgress(96);

  try {
    await setDoc(doc(db, 'videos', videoId), {
      id: videoId,
      title: safeTitle,
      description: safeDesc,
      format: params.format,
      mediaId,
      videoUrl: null,
      mimeType: mimeType.slice(0, 80),
      thumbnailUrl,
      durationSeconds: safeDuration,
      views: 0,
      hypes: 0,
      playlistId: params.playlistId || null,
      visibility: 'public',
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `videos/${videoId}`);
  }

  params.onProgress(100);

  return {
    id: videoId,
    title: safeTitle,
    description: safeDesc,
    format: params.format,
    videoUrl: `firestore://${mediaId}`,
    mediaId,
    mimeType,
    thumbnailUrl,
    durationSeconds: safeDuration,
    views: 0,
    hypes: 0,
    playlistId: params.playlistId || null,
    createdAt: new Date().toISOString(),
  };
}

export async function resolveVideoMediaUrl(
  videoOrMediaId: string,
  mimeType = 'video/mp4'
): Promise<string> {
  if (!videoOrMediaId.startsWith('firestore://') && videoOrMediaId.startsWith('/')) {
    return videoOrMediaId;
  }
  const mediaId = videoOrMediaId.replace(/^firestore:\/\//, '');
  const cached = mediaBlobUrlCache.get(mediaId);
  if (cached) return cached;

  const existing = mediaInFlight.get(mediaId);
  if (existing) return existing;

  const loader = (async () => {
    try {
      const idbBlob = await getCachedMediaBlob(mediaId);
      if (idbBlob) {
        const cachedUrl = URL.createObjectURL(idbBlob);
        mediaBlobUrlCache.set(mediaId, cachedUrl);
        return cachedUrl;
      }

      const q = query(
        collection(db, 'media', mediaId, 'chunks'),
        where('visibility', '==', 'public'),
        limit(400)
      );
      const snap = await getDocs(q);
      const chunks = snap.docs
        .map((d) => d.data() as { index: number; data: string })
        .sort((a, b) => a.index - b.index);
      const buffers = chunks.map((c) => base64ToUint8Array(c.data) as BlobPart);
      const blob = new Blob(buffers, { type: mimeType || 'video/mp4' });
      void putCachedMediaBlob(mediaId, blob);
      const url = URL.createObjectURL(blob);
      mediaBlobUrlCache.set(mediaId, url);
      return url;
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `media/${mediaId}/chunks`);
    } finally {
      mediaInFlight.delete(mediaId);
    }
  })();

  mediaInFlight.set(mediaId, loader);
  return loader;
}

export async function updateVideoDetails(
  video: VideoItem,
  updates: {
    title: string;
    description: string;
    format: VideoFormat;
    playlistId: string | null;
    thumbnailBlob?: Blob | null;
  }
): Promise<VideoItem> {
  const nextThumb =
    updates.thumbnailBlob
      ? await compressImageToDataUrl(updates.thumbnailBlob, 1080, 350_000, false)
      : video.thumbnailUrl;

  try {
    await updateDoc(doc(db, 'videos', video.id), {
      title: updates.title.trim().slice(0, 120),
      description: updates.description.trim().slice(0, 2000),
      format: updates.format,
      playlistId: updates.playlistId || null,
      thumbnailUrl: nextThumb,
      updatedAt: serverTimestamp(),
    });
    return {
      ...video,
      title: updates.title.trim().slice(0, 120),
      description: updates.description.trim().slice(0, 2000),
      format: updates.format,
      playlistId: updates.playlistId || null,
      thumbnailUrl: nextThumb,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `videos/${video.id}`);
  }
}

export async function deleteVideoRecord(video: VideoItem): Promise<void> {
  try {
    await deleteDoc(doc(db, 'videos', video.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `videos/${video.id}`);
  }

  if (video.mediaId) {
    try {
      const chunksSnap = await getDocs(
        query(
          collection(db, 'media', video.mediaId, 'chunks'),
          where('visibility', '==', 'public'),
          limit(400)
        )
      );
      await Promise.all(chunksSnap.docs.map((d) => deleteDoc(d.ref)));
      await deleteDoc(doc(db, 'media', video.mediaId));
    } catch {
      // Non-fatal cleanup
    }
  }
}

export async function incrementVideoView(videoId: string): Promise<number> {
  const ref = doc(db, 'videos', videoId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return 0;
    const next = Number(snap.data()?.views || 0) + 1;
    await updateDoc(ref, { views: next, updatedAt: serverTimestamp() });
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `videos/${videoId}`);
  }
}

export async function toggleVideoHype(
  videoId: string,
  action: 'hype' | 'unhype'
): Promise<number> {
  const ref = doc(db, 'videos', videoId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return 0;
    const current = Number(snap.data()?.hypes || 0);
    const next = action === 'hype' ? current + 1 : Math.max(0, current - 1);
    if (next === current) return current;
    await updateDoc(ref, { hypes: next, updatedAt: serverTimestamp() });
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `videos/${videoId}`);
  }
}

export async function createPostRecord(params: {
  type: PostType;
  text: string;
  imageFile: File | null;
  pollOptions: string[];
}): Promise<PostItem> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Owner sign-in is required.');

  const postId = makeId();
  const imageUrl =
    (params.type === 'photo_long' || params.type === 'photo_square') &&
    params.imageFile
      ? await compressImageToDataUrl(
          params.imageFile,
          1280,
          480_000,
          params.type === 'photo_square'
        )
      : null;

  const pollOptions: PollOption[] =
    params.type === 'poll'
      ? params.pollOptions
          .map((t) => t.trim().slice(0, 80))
          .filter(Boolean)
          .slice(0, 6)
          .map((t) => ({ id: makeId(), text: t, votes: 0 }))
      : [];

  if (params.type === 'poll' && pollOptions.length < 2) {
    throw new Error('Poll posts require at least 2 options.');
  }

  try {
    await setDoc(doc(db, 'posts', postId), {
      id: postId,
      type: params.type,
      text: params.text.trim().slice(0, 1500),
      imageUrl,
      pollOptions,
      hypes: 0,
      visibility: 'public',
      ownerUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: postId,
      type: params.type,
      text: params.text.trim().slice(0, 1500),
      imageUrl,
      pollOptions,
      hypes: 0,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `posts/${postId}`);
  }
}

export async function deletePostRecord(postId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'posts', postId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `posts/${postId}`);
  }
}

export async function togglePostHype(
  postId: string,
  action: 'hype' | 'unhype'
): Promise<number> {
  const ref = doc(db, 'posts', postId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return 0;
    const current = Number(snap.data()?.hypes || 0);
    const next = action === 'hype' ? current + 1 : Math.max(0, current - 1);
    if (next === current) return current;
    await updateDoc(ref, { hypes: next, updatedAt: serverTimestamp() });
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function voteOnPoll(
  postId: string,
  optionId: string
): Promise<PollOption[]> {
  const ref = doc(db, 'posts', postId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return [];
    const options = (snap.data()?.pollOptions || []) as PollOption[];
    const nextOptions = options.map((opt) =>
      opt.id === optionId ? { ...opt, votes: Number(opt.votes || 0) + 1 } : opt
    );
    await updateDoc(ref, {
      pollOptions: nextOptions,
      updatedAt: serverTimestamp(),
    });
    return nextOptions;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function createPlaylistRecord(
  title: string,
  description: string
): Promise<PlaylistItem> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Owner sign-in is required.');
  const playlistId = makeId();
  try {
    await setDoc(doc(db, 'playlists', playlistId), {
      id: playlistId,
      title: title.trim().slice(0, 80),
      description: description.trim().slice(0, 300),
      visibility: 'public',
      ownerUid: uid,
      createdAt: serverTimestamp(),
    });
    return {
      id: playlistId,
      title: title.trim().slice(0, 80),
      description: description.trim().slice(0, 300),
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `playlists/${playlistId}`);
  }
}

export async function deletePlaylistRecord(playlistId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'playlists', playlistId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `playlists/${playlistId}`);
  }
}

export async function addCommentRecord(params: {
  targetType: 'video' | 'post';
  targetId: string;
  authorName: string;
  authorAvatar: string | null;
  text: string;
}): Promise<CommentItem> {
  const commentId = makeId();
  const safeAvatar =
    params.authorAvatar && params.authorAvatar.length <= 180_000
      ? params.authorAvatar
      : null;
  const cleanName = params.authorName.trim().slice(0, 50) || 'Viewer';
  const cleanText = params.text.trim().slice(0, 600);
  try {
    await setDoc(doc(db, 'comments', commentId), {
      id: commentId,
      targetType: params.targetType,
      targetId: params.targetId,
      authorName: cleanName,
      authorAvatar: safeAvatar,
      text: cleanText,
      visibility: 'public',
      createdAt: serverTimestamp(),
    });
    return {
      id: commentId,
      targetType: params.targetType,
      targetId: params.targetId,
      authorName: cleanName,
      authorAvatar: safeAvatar,
      text: cleanText,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `comments/${commentId}`);
  }
}

export async function deleteCommentRecord(commentId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'comments', commentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `comments/${commentId}`);
  }
}

export async function savePublicProfile(
  profile: VisitorProfile
): Promise<PublicProfile> {
  const rawId = profile.id?.trim() || '';
  const id = /^[a-zA-Z0-9_-]{1,128}$/.test(rawId) ? rawId : makeId();
  const displayName = profile.displayName.trim().slice(0, 50) || 'Viewer';
  const channelName = '';
  const avatarDataUrl =
    profile.avatarDataUrl && profile.avatarDataUrl.length <= 220_000
      ? profile.avatarDataUrl
      : null;

  const ref = doc(db, 'profiles', id);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        displayName,
        channelName,
        avatarDataUrl,
        updatedAt: serverTimestamp(),
      });
      const existingData = existingSnap.data();
      return {
        id,
        displayName,
        channelName,
        avatarDataUrl,
        friendCount: Number(existingData?.friendCount || 0),
        createdAt: toIsoDate(existingData?.createdAt),
      };
    }

    await setDoc(ref, {
      id,
      displayName,
      channelName,
      avatarDataUrl,
      friendCount: 0,
      visibility: 'public',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      displayName,
      channelName,
      avatarDataUrl,
      friendCount: 0,
      createdAt: new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `profiles/${id}`);
  }
}

export async function toggleProfileFriend(
  profileId: string,
  action: 'friend' | 'unfriend'
): Promise<number> {
  const ref = doc(db, 'profiles', profileId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return 0;
    const current = Number(snap.data()?.friendCount || 0);
    const next = action === 'friend' ? current + 1 : Math.max(0, current - 1);
    if (next === current) return current;
    await updateDoc(ref, { friendCount: next, updatedAt: serverTimestamp() });
    return next;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `profiles/${profileId}`);
  }
}

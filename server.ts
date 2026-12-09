import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';

dotenv.config();

type VideoFormat = 'long' | 'short';
type PostType = 'text' | 'photo_long' | 'photo_square' | 'poll';

interface LiveConfig {
  isLive: boolean;
  title: string;
  description: string;
  streamUrl: string;
}

interface ChannelConfig {
  name: string;
  bio: string;
  logoUrl: string | null;
  supporterCount: number;
  live: LiveConfig;
}

interface VideoItem {
  id: string;
  title: string;
  description: string;
  format: VideoFormat;
  videoUrl: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  views: number;
  hypes: number;
  playlistId: string | null;
  createdAt: string;
}

interface PollOption {
  id: string;
  text: string;
  votes: number;
}

interface PostItem {
  id: string;
  type: PostType;
  text: string;
  imageUrl: string | null;
  pollOptions: PollOption[];
  hypes: number;
  createdAt: string;
}

interface CommentItem {
  id: string;
  targetType: 'video' | 'post';
  targetId: string;
  authorName: string;
  authorAvatar: string | null;
  text: string;
  createdAt: string;
}

interface PlaylistItem {
  id: string;
  title: string;
  description: string;
  createdAt: string;
}

interface PublicProfileRecord {
  id: string;
  displayName: string;
  channelName: string;
  avatarDataUrl: string | null;
  friendCount: number;
  createdAt: string;
}

interface StoreData {
  channel: ChannelConfig;
  videos: VideoItem[];
  posts: PostItem[];
  comments: CommentItem[];
  playlists: PlaylistItem[];
  profiles: PublicProfileRecord[];
  ownerPinHash: string | null;
}

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const dataDir = path.resolve(process.cwd(), 'data');
const uploadsDir = path.resolve(dataDir, 'uploads');
const storePath = path.resolve(dataDir, 'store.json');

fs.mkdirSync(uploadsDir, { recursive: true });

const DEFAULT_STORE: StoreData = {
  channel: {
    name: 'FLIXO',
    bio: 'Official FLIXO personal video channel. Watch Long videos, vertical Shorts, community posts, and support the channel directly.',
    logoUrl: null,
    supporterCount: 0,
    live: {
      isLive: false,
      title: '',
      description: '',
      streamUrl: '',
    },
  },
  videos: [],
  posts: [],
  comments: [],
  playlists: [],
  profiles: [],
  ownerPinHash: null,
};

function readStore(): StoreData {
  try {
    if (!fs.existsSync(storePath)) {
      writeStore(DEFAULT_STORE);
      return structuredClone(DEFAULT_STORE);
    }
    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      channel: {
        name:
          typeof parsed.channel?.name === 'string' && parsed.channel.name.trim()
            ? parsed.channel.name.trim()
            : DEFAULT_STORE.channel.name,
        bio:
          typeof parsed.channel?.bio === 'string'
            ? parsed.channel.bio
            : DEFAULT_STORE.channel.bio,
        logoUrl:
          typeof parsed.channel?.logoUrl === 'string'
            ? parsed.channel.logoUrl
            : null,
        supporterCount:
          typeof parsed.channel?.supporterCount === 'number' &&
          parsed.channel.supporterCount >= 0
            ? Math.floor(parsed.channel.supporterCount)
            : 0,
        live: {
          isLive: Boolean(parsed.channel?.live?.isLive),
          title:
            typeof parsed.channel?.live?.title === 'string'
              ? parsed.channel.live.title
              : '',
          description:
            typeof parsed.channel?.live?.description === 'string'
              ? parsed.channel.live.description
              : '',
          streamUrl:
            typeof parsed.channel?.live?.streamUrl === 'string'
              ? parsed.channel.live.streamUrl
              : '',
        },
      },
      videos: Array.isArray(parsed.videos)
        ? parsed.videos.map((v) => ({
            ...v,
            hypes: typeof v.hypes === 'number' && v.hypes >= 0 ? v.hypes : 0,
            playlistId: typeof v.playlistId === 'string' ? v.playlistId : null,
          }))
        : [],
      posts: Array.isArray(parsed.posts)
        ? parsed.posts.map((p) => ({
            ...p,
            hypes: typeof p.hypes === 'number' && p.hypes >= 0 ? p.hypes : 0,
            pollOptions: Array.isArray(p.pollOptions) ? p.pollOptions : [],
          }))
        : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      playlists: Array.isArray(parsed.playlists) ? parsed.playlists : [],
      profiles: Array.isArray(parsed.profiles) ? parsed.profiles : [],
      ownerPinHash:
        typeof parsed.ownerPinHash === 'string' ? parsed.ownerPinHash : null,
    };
  } catch {
    return structuredClone(DEFAULT_STORE);
  }
}

function writeStore(nextStore: StoreData): void {
  const tmpPath = `${storePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(nextStore, null, 2), 'utf8');
  fs.renameSync(tmpPath, storePath);
}

function safeDeleteUpload(urlPath: string | null): void {
  if (!urlPath || !urlPath.startsWith('/uploads/')) {
    return;
  }
  const filename = path.basename(urlPath);
  if (!filename || filename === '.' || filename === '..') {
    return;
  }
  const candidate = path.resolve(uploadsDir, filename);
  if (!candidate.startsWith(uploadsDir + path.sep)) {
    return;
  }
  try {
    if (fs.existsSync(candidate)) {
      fs.unlinkSync(candidate);
    }
  } catch {
    // Ignore cleanup errors
  }
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyScryptPasscode(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function verifyEnvPasscode(input: string, envPasscode: string): boolean {
  const inputDigest = crypto.createHash('sha256').update(input).digest();
  const envDigest = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(inputDigest, envDigest);
}

function issueOwnerToken(): string {
  const payload = {
    role: 'owner',
    exp: Date.now() + 24 * 60 * 60 * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

function verifyOwnerToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return false;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (providedBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return false;

  try {
    const payload = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as { role?: string; exp?: number };
    return (
      payload.role === 'owner' &&
      typeof payload.exp === 'number' &&
      payload.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function requireOwner(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifyOwnerToken(token)) {
    res.status(401).json({ error: 'Owner passcode verification is required.' });
    return;
  }
  next();
}

function sanitizeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov', '.m4v', '.ogg', '.mkv']);
const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

const mediaStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const safeExt =
      file.fieldname === 'video'
        ? VIDEO_EXTS.has(rawExt)
          ? rawExt
          : '.mp4'
        : IMAGE_EXTS.has(rawExt)
          ? rawExt
          : '.jpg';
    cb(null, `${file.fieldname}-${crypto.randomUUID()}${safeExt}`);
  },
});

const uploadVideoMiddleware = multer({
  storage: mediaStorage,
  limits: {
    fileSize: 500 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (file.fieldname === 'video') {
      if (file.mimetype.startsWith('video/') || VIDEO_EXTS.has(ext)) {
        cb(null, true);
        return;
      }
      cb(new Error('Please select a valid video file (MP4, WebM, MOV).'));
      return;
    }
    if (file.fieldname === 'thumbnail') {
      if (file.mimetype.startsWith('image/') || IMAGE_EXTS.has(ext)) {
        cb(null, true);
        return;
      }
      cb(new Error('Thumbnail must be an image file.'));
      return;
    }
    cb(new Error('Unexpected upload field.'));
  },
});

const uploadImageMiddleware = multer({
  storage: mediaStorage,
  limits: {
    fileSize: 25 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (file.mimetype.startsWith('image/') || IMAGE_EXTS.has(ext)) {
      cb(null, true);
      return;
    }
    cb(new Error('Please select a valid image file (JPG, PNG, WebP).'));
  },
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.use(
    '/uploads',
    express.static(uploadsDir, {
      dotfiles: 'deny',
      fallthrough: false,
      maxAge: '7d',
    })
  );

  // Full channel & feed payload
  app.get('/api/channel', (_req, res) => {
    const store = readStore();
    const sortedVideos = [...store.videos].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const sortedPosts = [...store.posts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const sortedPlaylists = [...store.playlists].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const sortedComments = [...store.comments].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const sortedProfiles = [...store.profiles].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    res.json({
      channel: store.channel,
      videos: sortedVideos,
      posts: sortedPosts,
      playlists: sortedPlaylists,
      comments: sortedComments,
      profiles: sortedProfiles,
    });
  });

  // Public visitor profiles (create/update & Friend toggle — cannot upload videos)
  app.post('/api/profiles', (req, res) => {
    const existingId =
      typeof req.body?.id === 'string' ? req.body.id.trim() : '';
    const displayName =
      typeof req.body?.displayName === 'string'
        ? req.body.displayName.trim().slice(0, 50)
        : '';
    const channelName =
      typeof req.body?.channelName === 'string'
        ? req.body.channelName.trim().slice(0, 50)
        : '';
    const rawAvatar =
      typeof req.body?.avatarDataUrl === 'string' &&
      req.body.avatarDataUrl.startsWith('data:image/') &&
      req.body.avatarDataUrl.length < 300000
        ? req.body.avatarDataUrl
        : null;

    if (!displayName && !channelName) {
      res.status(400).json({ error: 'Please enter a profile name or channel name.' });
      return;
    }

    const store = readStore();
    const existing = existingId
      ? store.profiles.find((p) => p.id === existingId)
      : undefined;

    if (existing) {
      existing.displayName = displayName || existing.displayName;
      existing.channelName = channelName;
      if (rawAvatar !== null) existing.avatarDataUrl = rawAvatar;
      writeStore(store);
      res.json({ profile: existing });
      return;
    }

    const newProfile: PublicProfileRecord = {
      id: crypto.randomUUID(),
      displayName: displayName || channelName,
      channelName,
      avatarDataUrl: rawAvatar,
      friendCount: 0,
      createdAt: new Date().toISOString(),
    };
    store.profiles.unshift(newProfile);
    writeStore(store);
    res.status(201).json({ profile: newProfile });
  });

  app.post('/api/profiles/:id/friend', (req, res) => {
    const profileId = String(req.params.id || '');
    const action = req.body?.action === 'unfriend' ? 'unfriend' : 'friend';
    const store = readStore();
    const target = store.profiles.find((p) => p.id === profileId);
    if (!target) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    target.friendCount =
      action === 'friend'
        ? target.friendCount + 1
        : Math.max(0, target.friendCount - 1);
    writeStore(store);
    res.json({ friendCount: target.friendCount });
  });

  // Visitor Support toggle
  app.post('/api/channel/support', (req, res) => {
    const action = req.body?.action === 'unsupport' ? 'unsupport' : 'support';
    const store = readStore();
    if (action === 'support') {
      store.channel.supporterCount += 1;
    } else {
      store.channel.supporterCount = Math.max(0, store.channel.supporterCount - 1);
    }
    writeStore(store);
    res.json({ supporterCount: store.channel.supporterCount });
  });

  // Video view & hype
  app.post('/api/videos/:id/view', (req, res) => {
    const videoId = String(req.params.id || '');
    const store = readStore();
    const target = store.videos.find((v) => v.id === videoId);
    if (!target) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    target.views += 1;
    writeStore(store);
    res.json({ views: target.views });
  });

  app.post('/api/videos/:id/hype', (req, res) => {
    const videoId = String(req.params.id || '');
    const action = req.body?.action === 'unhype' ? 'unhype' : 'hype';
    const store = readStore();
    const target = store.videos.find((v) => v.id === videoId);
    if (!target) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    target.hypes =
      action === 'hype' ? target.hypes + 1 : Math.max(0, target.hypes - 1);
    writeStore(store);
    res.json({ hypes: target.hypes });
  });

  // Post hype & poll voting
  app.post('/api/posts/:id/hype', (req, res) => {
    const postId = String(req.params.id || '');
    const action = req.body?.action === 'unhype' ? 'unhype' : 'hype';
    const store = readStore();
    const target = store.posts.find((p) => p.id === postId);
    if (!target) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    target.hypes =
      action === 'hype' ? target.hypes + 1 : Math.max(0, target.hypes - 1);
    writeStore(store);
    res.json({ hypes: target.hypes });
  });

  app.post('/api/posts/:id/vote', (req, res) => {
    const postId = String(req.params.id || '');
    const optionId = typeof req.body?.optionId === 'string' ? req.body.optionId : '';
    const store = readStore();
    const target = store.posts.find((p) => p.id === postId);
    if (!target || target.type !== 'poll') {
      res.status(404).json({ error: 'Poll not found.' });
      return;
    }
    const opt = target.pollOptions.find((o) => o.id === optionId);
    if (!opt) {
      res.status(400).json({ error: 'Invalid poll option.' });
      return;
    }
    opt.votes += 1;
    writeStore(store);
    res.json({ pollOptions: target.pollOptions });
  });

  // Comments (public add, owner delete)
  app.post('/api/comments', (req, res) => {
    const targetType = req.body?.targetType === 'post' ? 'post' : 'video';
    const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId.trim() : '';
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    const authorName =
      typeof req.body?.authorName === 'string' && req.body.authorName.trim()
        ? req.body.authorName.trim().slice(0, 50)
        : 'Viewer';
    const rawAvatar =
      typeof req.body?.authorAvatar === 'string' &&
      req.body.authorAvatar.startsWith('data:image/') &&
      req.body.authorAvatar.length < 250000
        ? req.body.authorAvatar
        : null;

    if (!targetId || !text || text.length > 600) {
      res.status(400).json({ error: 'Comment must be 1 to 600 characters.' });
      return;
    }

    const store = readStore();
    const exists =
      targetType === 'video'
        ? store.videos.some((v) => v.id === targetId)
        : store.posts.some((p) => p.id === targetId);
    if (!exists) {
      res.status(404).json({ error: 'Target item not found.' });
      return;
    }

    const comment: CommentItem = {
      id: crypto.randomUUID(),
      targetType,
      targetId,
      authorName,
      authorAvatar: rawAvatar,
      text,
      createdAt: new Date().toISOString(),
    };
    store.comments.unshift(comment);
    writeStore(store);
    res.status(201).json({ comment });
  });

  app.delete('/api/comments/:id', requireOwner, (req, res) => {
    const commentId = String(req.params.id || '');
    const store = readStore();
    const idx = store.comments.findIndex((c) => c.id === commentId);
    if (idx === -1) {
      res.status(404).json({ error: 'Comment not found.' });
      return;
    }
    store.comments.splice(idx, 1);
    writeStore(store);
    res.json({ deletedId: commentId });
  });

  // Owner status & PIN auth
  app.get('/api/owner/status', (req, res) => {
    const envPasscode = process.env.OWNER_PASSCODE?.trim();
    const store = readStore();
    const token = extractBearerToken(req);
    res.json({
      isEnvConfigured: Boolean(envPasscode),
      isPinClaimed: Boolean(store.ownerPinHash),
      isAuthenticated: verifyOwnerToken(token),
    });
  });

  app.post('/api/owner/claim', (req, res) => {
    const envPasscode = process.env.OWNER_PASSCODE?.trim();
    if (envPasscode) {
      res.status(403).json({
        error: 'An owner passcode is already configured in environment settings.',
      });
      return;
    }
    const store = readStore();
    if (store.ownerPinHash) {
      res.status(409).json({
        error: 'Owner PIN has already been set. Enter your existing PIN to unlock.',
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({ error: 'PIN must be between 4 and 64 characters.' });
      return;
    }

    store.ownerPinHash = hashPasscode(passcode);
    writeStore(store);
    res.status(201).json({ token: issueOwnerToken() });
  });

  app.post('/api/owner/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Please enter your owner PIN.' });
      return;
    }

    const envPasscode = process.env.OWNER_PASSCODE?.trim();
    if (envPasscode) {
      if (!verifyEnvPasscode(passcode, envPasscode)) {
        res.status(401).json({ error: 'Incorrect owner passcode.' });
        return;
      }
      res.json({ token: issueOwnerToken() });
      return;
    }

    const store = readStore();
    if (!store.ownerPinHash) {
      res.status(409).json({ error: 'Owner PIN has not been set up yet.' });
      return;
    }

    if (!verifyScryptPasscode(passcode, store.ownerPinHash)) {
      res.status(401).json({ error: 'Incorrect owner PIN.' });
      return;
    }

    res.json({ token: issueOwnerToken() });
  });

  app.post('/api/owner/change-pin', requireOwner, (req, res) => {
    const envPasscode = process.env.OWNER_PASSCODE?.trim();
    if (envPasscode) {
      res.status(403).json({
        error: 'Passcode is managed via server environment settings.',
      });
      return;
    }
    const nextPin = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';
    if (nextPin.length < 4 || nextPin.length > 64) {
      res.status(400).json({ error: 'New PIN must be between 4 and 64 characters.' });
      return;
    }
    const store = readStore();
    store.ownerPinHash = hashPasscode(nextPin);
    writeStore(store);
    res.json({ ok: true });
  });

  // Channel & Live management (owner only)
  app.put('/api/channel', requireOwner, (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const bio = typeof req.body?.bio === 'string' ? req.body.bio.trim() : '';
    if (!name || name.length > 60) {
      res.status(400).json({ error: 'Channel name must be 1 to 60 characters.' });
      return;
    }
    if (bio.length > 400) {
      res.status(400).json({ error: 'Description must be 400 characters or fewer.' });
      return;
    }
    const store = readStore();
    store.channel.name = name;
    store.channel.bio = bio;
    writeStore(store);
    res.json({ channel: store.channel });
  });

  app.put('/api/channel/live', requireOwner, (req, res) => {
    const isLive = Boolean(req.body?.isLive);
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 120) : '';
    const description =
      typeof req.body?.description === 'string'
        ? req.body.description.trim().slice(0, 500)
        : '';
    const streamUrl =
      typeof req.body?.streamUrl === 'string'
        ? sanitizeHttpUrl(req.body.streamUrl)
        : '';

    const store = readStore();
    store.channel.live = {
      isLive,
      title,
      description,
      streamUrl,
    };
    writeStore(store);
    res.json({ channel: store.channel });
  });

  app.post(
    '/api/channel/logo',
    requireOwner,
    uploadImageMiddleware.single('logo'),
    (req, res) => {
      if (!req.file) {
        res.status(400).json({ error: 'Please select an image file for the channel logo.' });
        return;
      }
      const store = readStore();
      const previousLogo = store.channel.logoUrl;
      store.channel.logoUrl = `/uploads/${req.file.filename}`;
      writeStore(store);
      safeDeleteUpload(previousLogo);
      res.json({ channel: store.channel });
    }
  );

  app.delete('/api/channel/logo', requireOwner, (_req, res) => {
    const store = readStore();
    const previousLogo = store.channel.logoUrl;
    store.channel.logoUrl = null;
    writeStore(store);
    safeDeleteUpload(previousLogo);
    res.json({ channel: store.channel });
  });

  // Video Upload / Edit / Delete (owner only)
  app.post(
    '/api/videos',
    requireOwner,
    uploadVideoMiddleware.fields([
      { name: 'video', maxCount: 1 },
      { name: 'thumbnail', maxCount: 1 },
    ]),
    (req, res) => {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const videoFile = files?.video?.[0];
      const thumbFile = files?.thumbnail?.[0];

      if (!videoFile) {
        if (thumbFile) safeDeleteUpload(`/uploads/${thumbFile.filename}`);
        res.status(400).json({ error: 'Please select a video file to upload.' });
        return;
      }

      const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const description =
        typeof req.body?.description === 'string' ? req.body.description.trim() : '';
      const rawFormat: VideoFormat = req.body?.format === 'short' ? 'short' : 'long';
      const rawDuration = Number(req.body?.durationSeconds);
      const durationSeconds =
        Number.isFinite(rawDuration) && rawDuration >= 0 ? Math.round(rawDuration) : 0;
      const playlistId =
        typeof req.body?.playlistId === 'string' && req.body.playlistId.trim()
          ? req.body.playlistId.trim()
          : null;

      if (!title || title.length > 120) {
        safeDeleteUpload(`/uploads/${videoFile.filename}`);
        if (thumbFile) safeDeleteUpload(`/uploads/${thumbFile.filename}`);
        res.status(400).json({ error: 'Video title must be between 1 and 120 characters.' });
        return;
      }

      if (description.length > 2000) {
        safeDeleteUpload(`/uploads/${videoFile.filename}`);
        if (thumbFile) safeDeleteUpload(`/uploads/${thumbFile.filename}`);
        res.status(400).json({ error: 'Description must be 2,000 characters or fewer.' });
        return;
      }

      const store = readStore();
      const validPlaylistId =
        playlistId && store.playlists.some((p) => p.id === playlistId) ? playlistId : null;

      const newVideo: VideoItem = {
        id: crypto.randomUUID(),
        title,
        description,
        format: rawFormat,
        videoUrl: `/uploads/${videoFile.filename}`,
        thumbnailUrl: thumbFile ? `/uploads/${thumbFile.filename}` : null,
        durationSeconds,
        views: 0,
        hypes: 0,
        playlistId: validPlaylistId,
        createdAt: new Date().toISOString(),
      };

      store.videos.unshift(newVideo);
      writeStore(store);

      res.status(201).json({ video: newVideo });
    }
  );

  app.patch('/api/videos/:id', requireOwner, (req, res) => {
    const videoId = String(req.params.id || '');
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const format: VideoFormat = req.body?.format === 'short' ? 'short' : 'long';
    const playlistId =
      typeof req.body?.playlistId === 'string' && req.body.playlistId.trim()
        ? req.body.playlistId.trim()
        : null;

    if (!title || title.length > 120) {
      res.status(400).json({ error: 'Video title must be between 1 and 120 characters.' });
      return;
    }

    const store = readStore();
    const target = store.videos.find((v) => v.id === videoId);
    if (!target) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }

    target.title = title;
    target.description = description;
    target.format = format;
    target.playlistId =
      playlistId && store.playlists.some((p) => p.id === playlistId) ? playlistId : null;
    writeStore(store);

    res.json({ video: target });
  });

  app.post(
    '/api/videos/:id/thumbnail',
    requireOwner,
    uploadImageMiddleware.single('thumbnail'),
    (req, res) => {
      const videoId = String(req.params.id || '');
      if (!req.file) {
        res.status(400).json({ error: 'Please select a thumbnail image.' });
        return;
      }
      const store = readStore();
      const target = store.videos.find((v) => v.id === videoId);
      if (!target) {
        safeDeleteUpload(`/uploads/${req.file.filename}`);
        res.status(404).json({ error: 'Video not found.' });
        return;
      }
      const previousThumb = target.thumbnailUrl;
      target.thumbnailUrl = `/uploads/${req.file.filename}`;
      writeStore(store);
      safeDeleteUpload(previousThumb);
      res.json({ video: target });
    }
  );

  app.delete('/api/videos/:id', requireOwner, (req, res) => {
    const videoId = String(req.params.id || '');
    const store = readStore();
    const index = store.videos.findIndex((v) => v.id === videoId);
    if (index === -1) {
      res.status(404).json({ error: 'Video not found.' });
      return;
    }
    const [removed] = store.videos.splice(index, 1);
    store.comments = store.comments.filter(
      (c) => !(c.targetType === 'video' && c.targetId === videoId)
    );
    writeStore(store);

    safeDeleteUpload(removed.videoUrl);
    safeDeleteUpload(removed.thumbnailUrl);

    res.json({ deletedId: videoId });
  });

  // Posts: Text, Photo (16:9 or 1:1), Poll (owner only)
  app.post(
    '/api/posts',
    requireOwner,
    uploadImageMiddleware.single('image'),
    (req, res) => {
      const rawType = String(req.body?.type || 'text');
      const allowedTypes = new Set(['text', 'photo_long', 'photo_square', 'poll']);
      const type = (allowedTypes.has(rawType) ? rawType : 'text') as PostType;
      const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';

      if ((type === 'text' || type === 'poll') && !text) {
        if (req.file) safeDeleteUpload(`/uploads/${req.file.filename}`);
        res.status(400).json({ error: 'Please write text for your post.' });
        return;
      }

      if ((type === 'photo_long' || type === 'photo_square') && !req.file) {
        res.status(400).json({ error: 'Please select a photo for this photo post.' });
        return;
      }

      let pollOptions: PollOption[] = [];
      if (type === 'poll') {
        try {
          const parsedOpts = JSON.parse(String(req.body?.pollOptions || '[]')) as unknown;
          if (Array.isArray(parsedOpts)) {
            pollOptions = parsedOpts
              .filter((o): o is string => typeof o === 'string' && o.trim().length > 0)
              .slice(0, 6)
              .map((optText) => ({
                id: crypto.randomUUID(),
                text: optText.trim().slice(0, 80),
                votes: 0,
              }));
          }
        } catch {
          pollOptions = [];
        }
        if (pollOptions.length < 2) {
          if (req.file) safeDeleteUpload(`/uploads/${req.file.filename}`);
          res.status(400).json({ error: 'Poll posts require at least 2 options.' });
          return;
        }
      }

      const newPost: PostItem = {
        id: crypto.randomUUID(),
        type,
        text: text.slice(0, 1500),
        imageUrl: req.file ? `/uploads/${req.file.filename}` : null,
        pollOptions,
        hypes: 0,
        createdAt: new Date().toISOString(),
      };

      const store = readStore();
      store.posts.unshift(newPost);
      writeStore(store);

      res.status(201).json({ post: newPost });
    }
  );

  app.delete('/api/posts/:id', requireOwner, (req, res) => {
    const postId = String(req.params.id || '');
    const store = readStore();
    const index = store.posts.findIndex((p) => p.id === postId);
    if (index === -1) {
      res.status(404).json({ error: 'Post not found.' });
      return;
    }
    const [removed] = store.posts.splice(index, 1);
    store.comments = store.comments.filter(
      (c) => !(c.targetType === 'post' && c.targetId === postId)
    );
    writeStore(store);
    safeDeleteUpload(removed.imageUrl);
    res.json({ deletedId: postId });
  });

  // Playlists (owner only)
  app.post('/api/playlists', requireOwner, (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    if (!title || title.length > 80) {
      res.status(400).json({ error: 'Playlist title must be 1 to 80 characters.' });
      return;
    }
    const store = readStore();
    const playlist: PlaylistItem = {
      id: crypto.randomUUID(),
      title,
      description: description.slice(0, 300),
      createdAt: new Date().toISOString(),
    };
    store.playlists.unshift(playlist);
    writeStore(store);
    res.status(201).json({ playlist });
  });

  app.delete('/api/playlists/:id', requireOwner, (req, res) => {
    const playlistId = String(req.params.id || '');
    const store = readStore();
    const idx = store.playlists.findIndex((p) => p.id === playlistId);
    if (idx === -1) {
      res.status(404).json({ error: 'Playlist not found.' });
      return;
    }
    store.playlists.splice(idx, 1);
    store.videos.forEach((v) => {
      if (v.playlistId === playlistId) v.playlistId = null;
    });
    writeStore(store);
    res.json({ deletedId: playlistId });
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({ error: 'File is too large.' });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    res.status(400).json({ error: err.message || 'Request failed.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FLIXO server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start FLIXO server:', error);
  process.exit(1);
});

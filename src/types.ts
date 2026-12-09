export type VideoFormat = 'long' | 'short';
export type PostType = 'text' | 'photo_long' | 'photo_square' | 'poll';
export type LanguageCode = 'en' | 'bn' | 'hi' | 'ar';
export type MainTab = 'home' | 'shorts' | 'flixo' | 'links' | 'profile';
export type ChannelSubTab = 'home' | 'videos' | 'shorts' | 'live' | 'posts' | 'playlists';

export interface LiveConfig {
  isLive: boolean;
  title: string;
  description: string;
  streamUrl: string;
}

export interface UpdatingFeatures {
  videos: boolean;
  shorts: boolean;
  posts: boolean;
  comments: boolean;
  profile: boolean;
}

export interface ChannelConfig {
  name: string;
  bio: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  supporterCount: number;
  live: LiveConfig;
  updatingFeatures: UpdatingFeatures;
}

export interface VideoItem {
  id: string;
  title: string;
  description: string;
  format: VideoFormat;
  videoUrl: string;
  mediaId?: string;
  mimeType?: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  views: number;
  hypes: number;
  playlistId: string | null;
  createdAt: string;
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
}

export interface PostItem {
  id: string;
  type: PostType;
  text: string;
  imageUrl: string | null;
  pollOptions: PollOption[];
  hypes: number;
  createdAt: string;
}

export interface CommentItem {
  id: string;
  targetType: 'video' | 'post';
  targetId: string;
  authorName: string;
  authorAvatar: string | null;
  text: string;
  createdAt: string;
}

export interface PlaylistItem {
  id: string;
  title: string;
  description: string;
  createdAt: string;
}

export interface OwnerStatus {
  isAuthenticated: boolean;
  email: string | null;
}

export interface YouTubeChannelLink {
  id: string;
  name: string;
  subtitle: string;
  url: string;
  logoUrl: string;
}

export interface VisitorProfile {
  id?: string;
  displayName: string;
  channelName: string;
  avatarDataUrl: string | null;
  mobileNumber: string;
  pinCode: string;
  textCode: string;
}

export interface PublicProfile {
  id: string;
  displayName: string;
  channelName: string;
  avatarDataUrl: string | null;
  friendCount: number;
  createdAt: string;
}

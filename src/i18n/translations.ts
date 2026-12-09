import type { LanguageCode } from '../types';

export const LANGUAGE_OPTIONS: { code: LanguageCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'bn', label: 'বাংলা (Bengali)' },
  { code: 'hi', label: 'हिन्दी (Hindi)' },
  { code: 'ar', label: 'العربية (Arabic)' },
];

export interface TranslationStrings {
  navHome: string;
  navShorts: string;
  navFlixo: string;
  navLinks: string;
  navProfile: string;
  support: string;
  supported: string;
  supporters: string;
  hype: string;
  hyped: string;
  share: string;
  comments: string;
  addComment: string;
  postComment: string;
  noComments: string;
  views: string;
  all: string;
  longVideos: string;
  shorts: string;
  posts: string;
  live: string;
  playlists: string;
  home: string;
  videos: string;
  searchPlaceholder: string;
  notifications: string;
  youtubeChannels: string;
  openYouTube: string;
  openInYtChannel: string;
  language: string;
  settings: string;
  autoplayNext: string;
  ownerStudio: string;
  uploadVideo: string;
  createPost: string;
  profileTitle: string;
  profileSubtitle: string;
  saveProfile: string;
  noVideosYet: string;
  noShortsYet: string;
  noPostsYet: string;
  noPlaylistsYet: string;
  noLiveNow: string;
  copiedLink: string;
  votes: string;
  friend: string;
  friended: string;
  friends: string;
  profiles: string;
}

const EN: TranslationStrings = {
  navHome: 'Home',
  navShorts: 'Shorts',
  navFlixo: 'Flixo Show',
  navLinks: 'Links',
  navProfile: 'Profile',
  support: 'SUPPORT',
  supported: 'SUPPORTED',
  supporters: 'Supporters',
  hype: 'Hype',
  hyped: 'Hyped',
  share: 'Share',
  comments: 'Comments',
  addComment: 'Write a comment...',
  postComment: 'Send',
  noComments: 'No comments yet. Be the first to comment.',
  views: 'views',
  all: 'All',
  longVideos: 'Long Videos',
  shorts: 'Shorts',
  posts: 'Posts',
  live: 'Live',
  playlists: 'Playlists',
  home: 'Home',
  videos: 'Videos',
  searchPlaceholder: 'Search videos, shorts, or posts...',
  notifications: 'Notifications',
  youtubeChannels: 'YouTube Channels',
  openYouTube: 'Open in YT Channel',
  openInYtChannel: 'Open in YT Channel',
  language: 'Language',
  settings: 'Settings',
  autoplayNext: 'Autoplay Next Video',
  ownerStudio: 'Owner Studio',
  uploadVideo: 'Upload Video',
  createPost: 'Create Post',
  profileTitle: 'Your Profile',
  profileSubtitle: 'Set up your personal profile name, channel name, gallery photo, and mobile or PIN code.',
  saveProfile: 'Save Profile',
  noVideosYet: 'No videos published yet',
  noShortsYet: 'No shorts uploaded yet',
  noPostsYet: 'No community posts yet',
  noPlaylistsYet: 'No playlists created yet',
  noLiveNow: 'No live stream active right now',
  copiedLink: 'Link copied to clipboard',
  votes: 'votes',
  friend: 'Friend',
  friended: 'Friended',
  friends: 'Friends',
  profiles: 'Profiles',
};

const BN: TranslationStrings = {
  navHome: 'হোম',
  navShorts: 'শর্টস',
  navFlixo: 'ফ্লিক্সো শো',
  navLinks: 'লিংক',
  navProfile: 'প্রোফাইল',
  support: 'SUPPORT',
  supported: 'SUPPORTED',
  supporters: 'সাপোর্টার',
  hype: 'হাইপ',
  hyped: 'হাইপড',
  share: 'শেয়ার',
  comments: 'কমেন্ট',
  addComment: 'কমেন্ট লিখুন...',
  postComment: 'পাঠান',
  noComments: 'এখনো কোনো কমেন্ট নেই। প্রথম কমেন্ট করুন।',
  views: 'ভিউ',
  all: 'সব',
  longVideos: 'লং ভিডিও',
  shorts: 'শর্টস',
  posts: 'পোস্ট',
  live: 'লাইভ',
  playlists: 'প্লেলিস্ট',
  home: 'হোম',
  videos: 'ভিডিও',
  searchPlaceholder: 'ভিডিও, শর্টস বা পোস্ট খুঁজুন...',
  notifications: 'নোটিফিকেশন',
  youtubeChannels: 'ইউটিউব চ্যানেল',
  openYouTube: 'ওপেন ইন ওয়াইটি চ্যানেল',
  openInYtChannel: 'ওপেন ইন ওয়াইটি চ্যানেল',
  language: 'ভাষা (Language)',
  settings: 'সেটিংস',
  autoplayNext: 'পরবর্তী ভিডিও অটো প্লে',
  ownerStudio: 'ওনার স্টুডিও',
  uploadVideo: 'ভিডিও আপলোড',
  createPost: 'পোস্ট তৈরি করুন',
  profileTitle: 'আপনার প্রোফাইল',
  profileSubtitle: 'আপনার নিজের প্রোফাইল নাম, চ্যানেলের নাম, গ্যালারি ফটো ও মোবাইল বা পিন কোড সেট করুন।',
  saveProfile: 'প্রোফাইল সেভ করুন',
  noVideosYet: 'এখনো কোনো ভিডিও আপলোড করা হয়নি',
  noShortsYet: 'এখনো কোনো শর্টস আপলোড করা হয়নি',
  noPostsYet: 'এখনো কোনো পোস্ট করা হয়নি',
  noPlaylistsYet: 'এখনো কোনো প্লেলিস্ট তৈরি করা হয়নি',
  noLiveNow: 'এই মুহূর্তে কোনো লাইভ চলছে না',
  copiedLink: 'লিংক কপি হয়েছে',
  votes: 'ভোট',
  friend: 'ফ্রেন্ড',
  friended: 'ফ্রেন্ডেড',
  friends: 'ফ্রেন্ডস',
  profiles: 'প্রোফাইলস',
};

const HI: TranslationStrings = {
  navHome: 'होम',
  navShorts: 'शॉर्ट्स',
  navFlixo: 'फ्लिक्सो शो',
  navLinks: 'लिंक',
  navProfile: 'प्रोफ़ाइल',
  support: 'SUPPORT',
  supported: 'SUPPORTED',
  supporters: 'सपोर्टर्स',
  hype: 'हाइप',
  hyped: 'हाइप्ड',
  share: 'शेयर',
  comments: 'कमेंट्स',
  addComment: 'कमेंट लिखें...',
  postComment: 'भेजें',
  noComments: 'अभी तक कोई कमेंट नहीं है।',
  views: 'व्यूज़',
  all: 'सभी',
  longVideos: 'लॉन्ग वीडियो',
  shorts: 'शॉर्ट्स',
  posts: 'पोस्ट',
  live: 'लाइव',
  playlists: 'प्लेलिस्ट',
  home: 'होम',
  videos: 'वीडियो',
  searchPlaceholder: 'वीडियो, शॉर्ट्स या पोस्ट खोजें...',
  notifications: 'नोटिफिकेशन',
  youtubeChannels: 'यूट्यूब चैनल',
  openYouTube: 'Open in YT Channel',
  openInYtChannel: 'Open in YT Channel',
  language: 'भाषा (Language)',
  settings: 'सेटिंग्स',
  autoplayNext: 'ऑटोप्ले अगला वीडियो',
  ownerStudio: 'ओनर स्टूडियो',
  uploadVideo: 'वीडियो अपलोड',
  createPost: 'पोस्ट बनाएँ',
  profileTitle: 'आपकी प्रोफ़ाइल',
  profileSubtitle: 'अपना प्रोफ़ाइल नाम, चैनल नाम, गैलरी फ़ोटो और मोबाइल या पिन कोड सेट करें।',
  saveProfile: 'प्रोफ़ाइल सेव करें',
  noVideosYet: 'अभी कोई वीडियो अपलोड नहीं हुआ है',
  noShortsYet: 'अभी कोई शॉर्ट वीडियो नहीं है',
  noPostsYet: 'अभी कोई पोस्ट नहीं है',
  noPlaylistsYet: 'अभी कोई प्लेलिस्ट नहीं है',
  noLiveNow: 'अभी कोई लाइव स्ट्रीम चालू नहीं है',
  copiedLink: 'लिंक कॉपी हो गया',
  votes: 'वोट',
  friend: 'फ्रेंड',
  friended: 'फ्रेंडेड',
  friends: 'फ्रेंड्स',
  profiles: 'प्रोफ़ाइल्स',
};

const AR: TranslationStrings = {
  navHome: 'الرئيسية',
  navShorts: 'شورتس',
  navFlixo: 'فليكسو شو',
  navLinks: 'روابط',
  navProfile: 'الملف',
  support: 'SUPPORT',
  supported: 'SUPPORTED',
  supporters: 'داعمين',
  hype: 'حماس',
  hyped: 'متحمس',
  share: 'مشاركة',
  comments: 'التعليقات',
  addComment: 'اكتب تعليقاً...',
  postComment: 'إرسال',
  noComments: 'لا توجد تعليقات بعد.',
  views: 'مشاهدة',
  all: 'الكل',
  longVideos: 'فيديوهات طويلة',
  shorts: 'شورتس',
  posts: 'المنشورات',
  live: 'مباشر',
  playlists: 'قوائم التشغيل',
  home: 'الرئيسية',
  videos: 'فيديوهات',
  searchPlaceholder: 'ابحث عن فيديو أو منشور...',
  notifications: 'الإشعارات',
  youtubeChannels: 'قنوات يوتيوب',
  openYouTube: 'Open in YT Channel',
  openInYtChannel: 'Open in YT Channel',
  language: 'اللغة (Language)',
  settings: 'الإعدادات',
  autoplayNext: 'تشغيل تلقائي للفيديو التالي',
  ownerStudio: 'استوديو المالك',
  uploadVideo: 'رفع فيديو',
  createPost: 'إنشاء منشور',
  profileTitle: 'ملفك الشخصي',
  profileSubtitle: 'أضف اسم الملف الشخصي واسم القناة وصورة من المعرض ورقم الجوال أو رمز PIN.',
  saveProfile: 'حفظ الملف',
  noVideosYet: 'لا توجد فيديوهات بعد',
  noShortsYet: 'لا توجد مقاطع قصيرة بعد',
  noPostsYet: 'لا توجد منشورات بعد',
  noPlaylistsYet: 'لا توجد قوائم تشغيل بعد',
  noLiveNow: 'لا يوجد بث مباشر حالياً',
  copiedLink: 'تم نسخ الرابط',
  votes: 'أصوات',
  friend: 'صديق',
  friended: 'أصدقاء',
  friends: 'أصدقاء',
  profiles: 'الملفات الشخصية',
};

export const TRANSLATIONS: Record<LanguageCode, TranslationStrings> = {
  en: EN,
  bn: BN,
  hi: HI,
  ar: AR,
};

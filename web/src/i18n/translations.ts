import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { LanguageCode } from '../types/watch';

const STORAGE_KEY = 'watchtogether_lang';

const en = {
  appName: 'WatchTogether',
  tagline: 'Watch videos together in real-time synced rooms',
  authSubtitle:
    'Sign in with Google to host screening rooms, sync playback seamlessly with Android & Web friends, and chat live.',
  signInGoogle: 'Sign in with Google',
  signOut: 'Sign out',
  signingIn: 'Signing in…',
  configWarningTitle: 'Firebase Web Config Required',
  configWarningBody:
    'Copy web/.env.example to web/.env.local and add your Firebase Web App API key for project gen-lang-client-0659233137.',
  lobbyTitle: 'Watch Together',
  lobbyDesc:
    'Create a room or enter an existing code from Android or Web to watch and chat in sync.',
  nicknameLabel: 'Your nickname',
  nicknameHint: 'e.g. Sara',
  roomCodeLabel: 'Room code or invite link',
  roomCodeHint: 'film-night',
  randomCode: 'Generate random code',
  enterRoom: 'Create / Join Room',
  joiningRoom: 'Joining room…',
  yourRooms: 'Your Rooms',
  noRoomsYet: 'No rooms yet. Create or join a room above to start watching together.',
  roomPrefix: 'Room',
  watchingCount: '{count} watching',
  membersTitle: 'Watching now',
  videoUrlHint: 'Direct MP4 / WebM / HLS or Google Drive link (https://…)',
  loadLink: 'Load Video',
  copyInvite: 'Copy Invite Link',
  inviteCopied: 'Room invite link copied!',
  leaveRoom: 'Leave Room',
  backToLobby: 'Back to Lobby',
  deleteRoom: 'Delete room',
  emptyStageTitle: 'No video selected yet',
  emptyStageDesc:
    'Paste a direct video link (MP4, WebM, HLS .m3u8) or a shared Google Drive link to start watching in sync.',
  localOnlyNotice:
    'Another participant selected a local device file. Load a direct HTTPS or Google Drive URL to play on all devices.',
  chatTitle: 'Live Chat',
  chatHint: 'Write a message…',
  send: 'Send',
  chatEmpty: 'Room chat is quiet. Say hello!',
  syncedBadge: 'In Sync',
  clickToSync: 'Browser blocked autoplay — click to play in sync',
  videoError:
    'Could not play this video stream. Verify the URL is a direct video file or that Google Drive sharing is set to "Anyone with the link".',
  invalidUrl: 'Enter a valid http:// or https:// video URL or Google Drive link.',
  invalidRoomInput: 'Enter both a nickname and a valid room code (letters, numbers, - or _).',
  languageToggle: 'فارسی',
  actionJoined: '{nick} joined',
  actionLeft: '{nick} left',
  actionPlayed: '{nick} played',
  actionPaused: '{nick} paused',
  actionSeeked: '{nick} jumped to {time}',
  actionChangedSource: '{nick} changed the video',
  loadingRoom: 'Connecting to room…',
  statusPlaying: 'Playing',
  statusPaused: 'Paused',
  ownerBadge: 'Host',
} as const;

export type TranslationKey = keyof typeof en;

const fa: Record<TranslationKey, string> = {
  appName: 'WatchTogether',
  tagline: 'تماشای همزمان ویدیو در اتاق‌های هماهنگ با چت زنده',
  authSubtitle:
    'برای ساخت اتاق، همگام‌سازی پخش با دوستان در اندروید و وب و گفتگوی زنده با گوگل وارد شوید.',
  signInGoogle: 'ورود با گوگل',
  signOut: 'خروج',
  signingIn: 'در حال ورود…',
  configWarningTitle: 'تنظیم کلید وب فایربیس لازم است',
  configWarningBody:
    'فایل web/.env.example را به web/.env.local کپی کنید و کلید وب پروژه gen-lang-client-0659233137 را قرار دهید.',
  lobbyTitle: 'تماشای همزمان',
  lobbyDesc:
    'یک اتاق بسازید یا کد اتاق اندروید/وب را وارد کنید تا همزمان فیلم ببینید و چت کنید.',
  nicknameLabel: 'اسم شما',
  nicknameHint: 'مثلاً سارا',
  roomCodeLabel: 'کد اتاق یا لینک دعوت',
  roomCodeHint: 'film-night',
  randomCode: 'کد تصادفی',
  enterRoom: 'ساخت / ورود به اتاق',
  joiningRoom: 'در حال ورود به اتاق…',
  yourRooms: 'اتاق‌های شما',
  noRoomsYet: 'هنوز اتاقی ندارید. از بالا یک اتاق بسازید یا وارد شوید.',
  roomPrefix: 'اتاق',
  watchingCount: '{count} نفر آنلاین',
  membersTitle: 'اعضای حاضر',
  videoUrlHint: 'لینک مستقیم MP4 / WebM / HLS یا گوگل درایو (https://…)',
  loadLink: 'پخش از لینک',
  copyInvite: 'کپی لینک دعوت',
  inviteCopied: 'لینک دعوت اتاق کپی شد!',
  leaveRoom: 'خروج از اتاق',
  backToLobby: 'بازگشت به لابی',
  deleteRoom: 'حذف اتاق',
  emptyStageTitle: 'هنوز فیلمی انتخاب نشده',
  emptyStageDesc:
    'لینک مستقیم ویدیو (MP4، WebM، HLS) یا لینک اشتراکی گوگل درایو را وارد کنید تا پخش همزمان شروع شود.',
  localOnlyNotice:
    'یکی از اعضا فایل محلی گوشی انتخاب کرده است. برای پخش روی همه دستگاه‌ها لینک مستقیم HTTPS یا گوگل درایو وارد کنید.',
  chatTitle: 'گفتگوی زنده',
  chatHint: 'پیام بنویسید…',
  send: 'ارسال',
  chatEmpty: 'چت اتاق خالی است. سلام کنید!',
  syncedBadge: 'هماهنگ',
  clickToSync: 'مرورگر پخش خودکار را متوقف کرد — برای همگام‌سازی کلیک کنید',
  videoError:
    'ویدیو باز نشد. مطمئن شوید لینک مستقیم ویدیو است یا دسترسی گوگل درایو روی «هر کسی که لینک دارد» باشد.',
  invalidUrl: 'لینک باید با https:// یا http:// شروع شود یا لینک گوگل درایو باشد.',
  invalidRoomInput: 'اسم و کد اتاق معتبر (حروف، اعداد، - یا _) را وارد کنید.',
  languageToggle: 'English',
  actionJoined: '{nick} وارد شد',
  actionLeft: '{nick} رفت',
  actionPlayed: '{nick} پخش کرد',
  actionPaused: '{nick} مکث کرد',
  actionSeeked: '{nick} به {time} رفت',
  actionChangedSource: '{nick} لینک ویدیو را عوض کرد',
  loadingRoom: 'در حال اتصال به اتاق…',
  statusPlaying: 'در حال پخش',
  statusPaused: 'متوقف',
  ownerBadge: 'میزبان',
};

const dictionaries: Record<LanguageCode, Record<TranslationKey, string>> = { en, fa };

interface I18nContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  toggleLang: () => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'fa' ? 'fa' : 'en';
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang: (next) => setLangState(next === 'fa' ? 'fa' : 'en'),
      toggleLang: () => setLangState((prev) => (prev === 'fa' ? 'en' : 'fa')),
      t: (key, vars) => {
        let text = dictionaries[lang][key] ?? en[key];
        if (vars) {
          for (const [k, v] of Object.entries(vars)) {
            text = text.replace(`{${k}}`, String(v));
          }
        }
        return text;
      },
    }),
    [lang]
  );

  return React.createElement(I18nContext.Provider, { value }, children);
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}

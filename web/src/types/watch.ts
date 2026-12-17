import type { Timestamp } from 'firebase/firestore';

export type RoomSourceType = 'NONE' | 'URL' | 'GDRIVE' | 'LOCAL';
export type MessageKind = 'CHAT' | 'SYS';
export type LanguageCode = 'en' | 'fa';

export interface UserProfile {
  userId: string;
  nickname: string;
  languageCode: LanguageCode;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface WatchRoom {
  id: string;
  ownerId: string;
  title: string;
  sourceUrl: string;
  sourceTitle: string;
  sourceType: RoomSourceType;
  playing: boolean;
  timeMs: number;
  lastActionBy: string;
  lastActionText: string;
  memberUids: string[];
  memberNames: string[];
  memberCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface RoomMessage {
  id: string;
  roomId: string;
  userId: string;
  nick: string;
  text: string;
  kind: MessageKind;
  memberUids: string[];
  createdAt: Timestamp | null;
}

export interface ResolvedVideoSource {
  canonicalUrl: string;
  playbackUrl: string;
  title: string;
  sourceType: Exclude<RoomSourceType, 'NONE' | 'LOCAL'>;
}

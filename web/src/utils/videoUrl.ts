import type { ResolvedVideoSource, RoomSourceType } from '../types/watch';

const ROOM_SANITIZER = /[^a-zA-Z0-9_-]/g;
const DRIVE_FILE_REGEX = /drive\.google\.com\/file\/d\/([\w-]+)/i;
const DRIVE_ID_PARAM_REGEX = /[?&]id=([\w-]+)/i;
const HTTP_URL_REGEX = /^https?:\/\/.+/i;

export function cleanRoomCode(raw: string): string {
  return raw.trim().replace(ROOM_SANITIZER, '').slice(0, 32);
}

export function cleanNickname(raw: string): string {
  return raw.trim().slice(0, 20);
}

export function generateRoomCode(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < 6; i += 1) {
    result += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return result;
}

export function extractRoomCodeFromInput(raw: string): string {
  const trimmed = raw.trim();
  const pathMatch = trimmed.match(/\/room\/([a-zA-Z0-9_-]{1,32})/i);
  if (pathMatch?.[1]) {
    return cleanRoomCode(pathMatch[1]);
  }
  const queryMatch = trimmed.match(/[?&]room=([a-zA-Z0-9_-]{1,32})/i);
  if (queryMatch?.[1]) {
    return cleanRoomCode(queryMatch[1]);
  }
  return cleanRoomCode(trimmed);
}

export function extractDriveId(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  const fileMatch = trimmed.match(DRIVE_FILE_REGEX);
  if (fileMatch?.[1]) return fileMatch[1];
  if (/drive\.google\.com/i.test(trimmed)) {
    const paramMatch = trimmed.match(DRIVE_ID_PARAM_REGEX);
    if (paramMatch?.[1]) return paramMatch[1];
  }
  return null;
}

export function resolveVideoSource(rawInput: string): ResolvedVideoSource | null {
  const trimmed = rawInput.trim().slice(0, 2000);
  const driveId = extractDriveId(trimmed);
  if (driveId) {
    const directDriveUrl = `https://drive.usercontent.google.com/download?export=download&confirm=t&id=${driveId}`;
    return {
      canonicalUrl: directDriveUrl,
      playbackUrl: directDriveUrl,
      title: `Google Drive (${driveId})`,
      sourceType: 'GDRIVE',
    };
  }
  if (!HTTP_URL_REGEX.test(trimmed)) {
    return null;
  }
  const guessedName =
    trimmed.split('/').pop()?.split('?')[0]?.trim() || 'Stream Video';
  return {
    canonicalUrl: trimmed,
    playbackUrl: trimmed,
    title: decodeSafe(guessedName).slice(0, 200),
    sourceType: 'URL',
  };
}

export function normalizeSourceType(raw: unknown): RoomSourceType {
  if (raw === 'URL' || raw === 'GDRIVE' || raw === 'LOCAL' || raw === 'NONE') {
    return raw;
  }
  return 'NONE';
}

export function clampTimeMs(ms: number): number {
  if (!Number.isFinite(ms)) return 0;
  return Math.round(Math.min(86_400_000, Math.max(0, ms)));
}

export function formatMillis(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0
    ? `${hours}:${pad(mins)}:${pad(secs)}`
    : `${pad(mins)}:${pad(secs)}`;
}

export function buildRoomInviteUrl(roomCode: string, origin: string): string {
  return `${origin.replace(/\/+$/, '')}/room/${cleanRoomCode(roomCode)}`;
}

function decodeSafe(input: string): string {
  try {
    return decodeURIComponent(input);
  } catch {
    return input;
  }
}

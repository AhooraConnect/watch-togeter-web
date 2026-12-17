import { describe, expect, it } from 'vitest';
import {
  buildRoomInviteUrl,
  clampTimeMs,
  cleanNickname,
  cleanRoomCode,
  extractDriveId,
  extractRoomCodeFromInput,
  formatMillis,
  generateRoomCode,
  normalizeSourceType,
  resolveVideoSource,
} from './videoUrl';

describe('videoUrl utilities', () => {
  it('sanitizes room codes matching Android & Firestore rules', () => {
    expect(cleanRoomCode('  film-night_01!@# ')).toBe('film-night_01');
    expect(cleanRoomCode('a'.repeat(50))).toHaveLength(32);
    expect(cleanRoomCode('   ')).toBe('');
  });

  it('extracts room codes from raw codes, /room/:code URLs, and query links', () => {
    expect(extractRoomCodeFromInput('ABC123')).toBe('ABC123');
    expect(
      extractRoomCodeFromInput('https://watch.example.com/room/ABC123')
    ).toBe('ABC123');
    expect(
      extractRoomCodeFromInput('https://watch.example.com/?room=film-night_2')
    ).toBe('film-night_2');
  });

  it('generates 6-character valid room codes', () => {
    const code = generateRoomCode();
    expect(code).toMatch(/^[a-z0-9]{6}$/);
    expect(cleanRoomCode(code)).toBe(code);
  });

  it('trims and caps nicknames at 20 characters', () => {
    expect(cleanNickname('  Sara  ')).toBe('Sara');
    expect(cleanNickname('1234567890123456789012345')).toHaveLength(20);
  });

  it('extracts Google Drive file IDs and builds direct playback URLs', () => {
    const shareUrl =
      'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing';
    expect(extractDriveId(shareUrl)).toBe('1AbCdEfGhIjKlMnOpQrStUvWxYz');

    const resolved = resolveVideoSource(shareUrl);
    expect(resolved).toEqual({
      canonicalUrl:
        'https://drive.usercontent.google.com/download?export=download&confirm=t&id=1AbCdEfGhIjKlMnOpQrStUvWxYz',
      playbackUrl:
        'https://drive.usercontent.google.com/download?export=download&confirm=t&id=1AbCdEfGhIjKlMnOpQrStUvWxYz',
      title: 'Google Drive (1AbCdEfGhIjKlMnOpQrStUvWxYz)',
      sourceType: 'GDRIVE',
    });

    expect(
      extractDriveId('https://drive.google.com/open?id=MyFile_12345')
    ).toBe('MyFile_12345');
  });

  it('resolves direct HTTPS video URLs and rejects invalid schemes', () => {
    const resolved = resolveVideoSource(
      'https://cdn.example.com/movies/Big%20Buck%20Bunny.mp4?token=1'
    );
    expect(resolved?.sourceType).toBe('URL');
    expect(resolved?.title).toBe('Big Buck Bunny.mp4');
    expect(resolveVideoSource('ftp://example.com/video.mp4')).toBeNull();
    expect(resolveVideoSource('not-a-url')).toBeNull();
  });

  it('clamps timeMs to integer values allowed by firestore.rules (0..86400000)', () => {
    expect(clampTimeMs(-500)).toBe(0);
    expect(clampTimeMs(12345.7)).toBe(12346);
    expect(Number.isInteger(clampTimeMs(999.4))).toBe(true);
    expect(clampTimeMs(999_999_999)).toBe(86_400_000);
    expect(clampTimeMs(Number.NaN)).toBe(0);
  });

  it('formats milliseconds into mm:ss and h:mm:ss', () => {
    expect(formatMillis(0)).toBe('00:00');
    expect(formatMillis(65_000)).toBe('01:05');
    expect(formatMillis(3_661_000)).toBe('1:01:01');
  });

  it('normalizes source types and builds invite URLs', () => {
    expect(normalizeSourceType('GDRIVE')).toBe('GDRIVE');
    expect(normalizeSourceType('UNKNOWN')).toBe('NONE');
    expect(buildRoomInviteUrl('ABC123', 'https://example.web.app/')).toBe(
      'https://example.web.app/room/ABC123'
    );
  });
});

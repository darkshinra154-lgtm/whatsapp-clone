import { describe, expect, it } from 'vitest';
import { callLabel, formatBytes, formatDuration, initials, isEmojiOnly, linkifyParts, messagePreview } from '../utils/format';

describe('format utils', () => {
  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(75)).toBe('1:15');
    expect(formatDuration(3725)).toBe('1:02:05');
  });

  it('formats file sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2.0 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('builds initials', () => {
    expect(initials('Ali Khan')).toBe('AK');
    expect(initials('sara')).toBe('S');
  });

  it('detects emoji-only messages', () => {
    expect(isEmojiOnly('😂😂')).toBe(true);
    expect(isEmojiOnly('hi 😂')).toBe(false);
    expect(isEmojiOnly('123')).toBe(false);
  });

  it('turns URLs into link parts without HTML', () => {
    const parts = linkifyParts('see https://example.com/a?b=1. ok <b>');
    expect(parts[1]).toEqual({ href: 'https://example.com/a?b=1' });
    expect(parts.at(-1)).toBe('. ok <b>');
  });

  it('describes messages for previews', () => {
    expect(messagePreview({ type: 'voice', media: { duration: 5 } })).toBe('🎤 Voice message (0:05)');
    expect(messagePreview({ deleted: true, senderId: 'me' }, 'me')).toBe('You deleted this message');
    expect(callLabel({ callType: 'video', status: 'missed' }, false)).toBe('Missed video call');
    expect(callLabel({ callType: 'voice', status: 'completed', duration: 65 }, true)).toBe('Outgoing voice call · 1:05');
  });
});

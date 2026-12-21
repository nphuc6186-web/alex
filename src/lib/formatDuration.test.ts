import { describe, it, expect } from 'vitest';
import { formatDuration } from './formatDuration';

describe('formatDuration', () => {
  it('formats under a minute', () => expect(formatDuration(59)).toBe('0:59'));
  it('pads seconds under 10', () => expect(formatDuration(125)).toBe('2:05'));
  it('formats exactly on a minute', () => expect(formatDuration(600)).toBe('10:00'));
});

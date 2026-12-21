import { describe, expect, it } from 'vitest';
import { buildCaptionChunks, captionTextAt } from './captions';
import type { WordTimestamp } from '../lib/db/types';

const words: WordTimestamp[] = [
  { text: 'You', startSec: 0, endSec: 0.3 },
  { text: 'wake', startSec: 0.3, endSec: 0.6 },
  { text: 'up', startSec: 0.6, endSec: 0.8 },
  { text: 'as', startSec: 0.8, endSec: 1.0 },
  { text: 'Odin', startSec: 1.0, endSec: 1.5 },
  { text: 'today', startSec: 1.5, endSec: 2.0 },
];

describe('captions', () => {
  it('buildCaptionChunks groups words into chunks of wordsPerChunk', () => {
    const chunks = buildCaptionChunks(words, 4);

    expect(chunks).toHaveLength(2);
    expect(chunks[0]).toEqual({ text: 'You wake up as', startSec: 0, endSec: 1.0 });
    expect(chunks[1]).toEqual({ text: 'Odin today', startSec: 1.0, endSec: 2.0 });
  });

  it('captionTextAt returns the chunk active at a given time', () => {
    const chunks = buildCaptionChunks(words, 4);

    expect(captionTextAt(chunks, 0.5)).toBe('You wake up as');
    expect(captionTextAt(chunks, 1.2)).toBe('Odin today');
  });

  it('captionTextAt returns empty string outside any chunk', () => {
    const chunks = buildCaptionChunks(words, 4);

    expect(captionTextAt(chunks, -1)).toBe('');
    expect(captionTextAt(chunks, 5)).toBe('');
  });
});
